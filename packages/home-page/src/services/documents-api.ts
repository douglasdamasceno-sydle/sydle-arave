import { CustomAPI, DefaultRestService } from '@sydle/ui-api';

/**
 * Configuração da API no SYDLE ONE: classe "Sugestão de destinação" do pacote "Apresentação - Portal" (br.com.arave.documents),
 * com os métodos públicos `listDocuments` e `document` (scripts de referência em `home-page/sydle-one/`).
 * Se ficar vazio, a seção "Destine seu Imposto de Renda" não aparece na home.
 */
export const DOCUMENTS_API_CLASS_ID = '6b2171cce9dcff7f1f83d303';
export const DOCUMENTS_LIST_METHOD = 'listDocuments';
export const DOCUMENTS_FILE_METHOD = 'document';

export interface ArDocument {
  id: string;
  title: string;
  summary?: string;
  /** Destaques em texto; "Título: texto" vira título em negrito + texto. */
  highlights: string[];
  /** Último dia em que o documento aparece no site, "AAAA-MM-DD". */
  deadline?: string;
  fileName?: string;
  /** Tamanho do arquivo em bytes. */
  size?: number;
  version?: string;
}

/** Cada documento dentro do `documentsJson` devolvido pelo método `listDocuments`. */
interface RawDocument {
  _id: string;
  title: string;
  summary?: string;
  highlights?: string[];
  deadline?: string;
  fileName?: string;
  size?: number;
  version?: string;
}

/* O ambiente não tem campo do tipo JSON, então a lista chega serializada em texto */
interface ListDocumentsResult {
  documentsJson?: string;
}

export class DocumentsApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'DocumentsApiError';
  }
}

export const isDocumentsApiConfigured = (): boolean => Boolean(DOCUMENTS_API_CLASS_ID);

/* ===== Formatação ===== */

const deadlineFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Prazo como "31/12/2026". "AAAA-MM-DD" é uma data de calendário pura: formatada em UTC para não voltar um dia. */
export const formatDeadline = (deadline?: string): string => {
  const parsed = deadline ? new Date(`${deadline}T00:00:00Z`) : undefined;
  return parsed && !isNaN(parsed.getTime()) ? deadlineFormat.format(parsed) : '';
};

/** Tamanho do arquivo legível: "6,0 MB". */
export const formatFileSize = (bytes?: number): string => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
};

/** Separa "Título: texto" de um destaque; sem dois-pontos curtos, tudo é texto. */
export const splitHighlight = (highlight: string): { title?: string; text: string } => {
  const index = highlight.indexOf(':');
  if (index > 0 && index <= 40) return { title: highlight.slice(0, index).trim(), text: highlight.slice(index + 1).trim() };
  return { text: highlight.trim() };
};

/* ===== Chamadas ===== */

let restService: DefaultRestService | undefined;
const getRestService = () => (restService ??= new DefaultRestService());

/**
 * URL do arquivo de um documento. É uma chamada GET ao método público `document`, montada com a mesma base
 * que a `@sydle/ui-api` usa nas outras chamadas, para ir direto no `<iframe src>` / `<a href>`.
 */
export const documentUrl = (document: ArDocument, download = false): string => {
  const { baseUrl, app } = getRestService().config;
  const body = JSON.stringify({ document: document.id, download: download || undefined, v: document.version });
  return `${baseUrl}${app}/_classId/${DOCUMENTS_API_CLASS_ID}/${DOCUMENTS_FILE_METHOD}?_body=${encodeURIComponent(body)}`;
};

const toDocument = (raw: RawDocument): ArDocument => ({
  id: raw._id,
  title: raw.title,
  summary: raw.summary || undefined,
  highlights: (raw.highlights ?? []).filter(Boolean),
  deadline: raw.deadline || undefined,
  fileName: raw.fileName || undefined,
  size: raw.size || undefined,
  version: raw.version || undefined,
});

const parseDocuments = (json?: string): RawDocument[] => {
  if (!json) return [];
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list : [];
  } catch {
    throw new DocumentsApiError('Não foi possível ler os documentos.');
  }
};

const listDocuments = async (): Promise<ArDocument[]> => {
  if (!isDocumentsApiConfigured()) throw new DocumentsApiError('Os documentos ainda não estão configurados.');

  const api = new CustomAPI(DOCUMENTS_API_CLASS_ID, getRestService());
  const response = await api.fetch<Record<string, never>, ListDocumentsResult>(
    DOCUMENTS_LIST_METHOD,
    {},
    { forcePost: true, requestParams: { public: true } },
  );

  if (response.error) {
    throw new DocumentsApiError('Não foi possível carregar o documento. Tente novamente.', response.error.status);
  }
  return parseDocuments(response.data?.documentsJson)
    .map(toDocument)
    .filter((document) => document.id && document.title);
};

/* Uma busca só por visita: a faixa do topo e a seção usam a mesma resposta */
let request: Promise<ArDocument[]> | undefined;

/** Documentos publicados e dentro do prazo; o mais recente primeiro. */
export const fetchDocuments = (): Promise<ArDocument[]> => {
  if (!request) {
    request = listDocuments();
    // Falhas não ficam em cache, para o "Tentar de novo" buscar de verdade
    request.catch(() => (request = undefined));
  }
  return request;
};
