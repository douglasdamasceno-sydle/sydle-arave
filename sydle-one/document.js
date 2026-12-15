/**
 * Método público `document` da classe "Sugestão de destinação" (pacote "Apresentação - Portal", br.com.arave.documents) —
 * devolve o arquivo (PDF) de um documento publicado e dentro do prazo. A URL deste método vai direto no
 * <iframe src> / <a href> da home, porque o campo Arquivo não é acessível para visitantes anônimos.
 *
 * Acesso do método: público (anônimo). Chamado por GET:
 *   /api/1/main/_classId/<DOCUMENT_CLASS_ID>/document?_body={"document","download","v"}
 *
 * Entrada (_input):
 *   document   _id do documento
 *   download   true para baixar (attachment); senão abre no navegador (inline)
 *   v          versão do arquivo, só para a URL mudar quando o arquivo é trocado; ignorada aqui
 * Saída:
 *   o arquivo, com cache longo; 404 se o documento não existir, não estiver publicado ou estiver vencido
 */

/* ===== Configuração ===== */

// Classe "Sugestão de destinação" (br.com.arave.documents.Documento)
const DOCUMENT_CLASS_ID = '6b2171cce9dcff7f1f83d303';

// Brasília está em UTC-3 o ano todo (sem horário de verão desde 2019)
const UTC_OFFSET_HOURS = 3;

// 7 dias: a URL leva a versão do arquivo, então trocar o PDF gera outra URL
const CACHE = 'public, max-age=604800';

const ID_VALIDO = /^[0-9a-f]{24}$/;

/* ===== Busca ===== */

const entrada = _input || {};

let documento = null;
if (typeof entrada.document === 'string' && ID_VALIDO.test(entrada.document)) {
  try {
    documento = _utils.getMethod('_classId', DOCUMENT_CLASS_ID, '_get')({ _id: entrada.document });
  } catch (e) {
    documento = null;
  }
}

function dentroDoPrazo(doc) {
  if (!doc.deadline) return true;
  const hoje = new Date(Date.now() - UTC_OFFSET_HOURS * 60 * 60 * 1000).toISOString().slice(0, 10);
  const prazo = new Date(new Date(doc.deadline).getTime() + 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return prazo >= hoje;
}

// Documento despublicado ou vencido some do site na hora, inclusive para quem guardou o link
const arquivo = documento && documento.published === true && dentroDoPrazo(documento) ? documento.file : null;

/* ===== Resposta ===== */

if (!arquivo) {
  _output._response = { status: 404, body: null };
} else {
  // returnFile devolve { _response } em vez de preencher o _output
  const resposta = _utils.ResponseHelper.returnFile(arquivo)._response;
  const nome = String(arquivo.name || 'documento.pdf').replace(/["\\\r\n]/g, '');
  resposta.headers = Object.assign({}, resposta.headers || {}, {
    'Cache-Control': CACHE,
    'Content-Type': arquivo.contentType || 'application/pdf',
    'Content-Disposition': `${entrada.download === true ? 'attachment' : 'inline'}; filename="${nome}"`,
    // A home roda em portal-arave-partner.sydle.com e o arquivo vem de arave-partner.sydle.one
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  _output._response = resposta;
}
