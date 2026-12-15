/**
 * Método público `listDocuments` da classe "Sugestão de destinação" (pacote "Apresentação - Portal", br.com.arave.documents) —
 * devolve os documentos publicados e dentro do prazo para a seção "Destine seu Imposto de Renda" da landing page.
 *
 * Classe: 6b2171cce9dcff7f1f83d303 (vai em `DOCUMENTS_API_CLASS_ID`, packages/home-page/src/services/documents-api.ts).
 * Acesso do método: público (anônimo), no mesmo esquema do `listAlbums`.
 *
 * Entrada (_input): nenhuma
 * Saída (_output):
 *   { documentsJson }
 *     texto JSON com [{ _id, title, summary, highlights, deadline, fileName, size, version }]
 *     (o ambiente não tem campo do tipo JSON; o site faz o JSON.parse)
 *
 * Aparece no site o documento com `published = true` e `deadline` vazio ou ainda não vencido
 * (o dia do prazo ainda conta). O arquivo em si sai pelo método público `document` (document.js).
 */

/* ===== Configuração ===== */

// Classe "Sugestão de destinação" (br.com.arave.documents.Documento)
const DOCUMENT_CLASS_ID = '6b2171cce9dcff7f1f83d303';

// Brasília está em UTC-3 o ano todo (sem horário de verão desde 2019)
const UTC_OFFSET_HOURS = 3;

const LIMITES = { documentos: 10 };

/* ===== Datas ===== */

/** "AAAA-MM-DD" do dia no horário de Brasília. */
function diaDeBrasilia(valor) {
  return new Date(new Date(valor).getTime() - UTC_OFFSET_HOURS * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** "AAAA-MM-DD" do prazo. Soma 12h antes de ler o dia: o campo data pode estar salvo na meia-noite de qualquer fuso. */
function diaDoPrazo(valor) {
  return new Date(new Date(valor).getTime() + 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const hoje = diaDeBrasilia(Date.now());

/* ===== Documentos ===== */

const resultado = _utils.getMethod('_classId', DOCUMENT_CLASS_ID, '_search')({
  query: { bool: { filter: [{ term: { published: true } }] } },
  sort: [{ _creationDate: 'desc' }],
  _source: ['title', 'summary', 'highlights', 'deadline', 'file'],
  size: LIMITES.documentos,
});

/* ===== Saída: só o que o site precisa, nada de dados internos do registro ===== */

const documentos = resultado.hits.hits
  .map(hit => {
    const documento = hit._source;
    return {
      _id: hit._id,
      title: documento.title,
      summary: documento.summary || undefined,
      highlights: (documento.highlights || []).filter(Boolean),
      deadline: documento.deadline ? diaDoPrazo(documento.deadline) : undefined,
      file: documento.file,
    };
  })
  .filter(documento => documento.file && documento.file._id)
  .filter(documento => !documento.deadline || documento.deadline >= hoje)
  .map(documento => ({
    _id: documento._id,
    title: documento.title,
    summary: documento.summary,
    highlights: documento.highlights,
    deadline: documento.deadline,
    fileName: documento.file.name,
    size: documento.file.length,
    // Muda quando o arquivo é trocado: a URL nova fura o cache do navegador
    version: String(documento.file.hash || documento.file._id).slice(0, 12),
  }));

_output.documentsJson = JSON.stringify(documentos);
