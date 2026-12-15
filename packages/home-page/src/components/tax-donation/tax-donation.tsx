import type { EventEmitter } from '@stencil/core';
import { Component, Event, h, Host, Prop, State } from '@stencil/core';

import type { ArDocument } from '../../services/documents-api';
import {
  documentUrl,
  fetchDocuments,
  formatDeadline,
  formatFileSize,
  isDocumentsApiConfigured,
  splitHighlight,
} from '../../services/documents-api';
import { renderIcon } from '../../utils/icons';

type LoadStatus = 'loading' | 'ready' | 'empty' | 'error';

/* Celular e tablet pequeno não mostram PDF dentro de iframe: abrem o arquivo numa aba (o leitor do aparelho assume) */
const canEmbedPdf = () => !window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;

/**
 * "Destine seu Imposto de Renda": seção da home e faixa de aviso do topo, as duas alimentadas pelo documento
 * publicado na classe "Documento" do SYDLE ONE (apresentação em PDF, prazo e destaques).
 */
@Component({
  tag: 'sy-lib-tax-donation',
  styleUrl: 'scss/index.scss',
  shadow: true,
})
export class TaxDonation {
  private dialogEl?: HTMLDialogElement;

  /* Botão que abriu o PDF: recebe o foco de volta ao fechar */
  private opener?: HTMLElement;

  /** "section" é a seção completa; "banner" é só a faixa de aviso do topo da home. */
  @Prop() variant: 'section' | 'banner' = 'section';

  @State() status: LoadStatus = 'loading';
  @State() document?: ArDocument;
  @State() viewerOpen = false;

  /** Não há documento publicado e dentro do prazo: a home esconde seção, faixa e link do rodapé. */
  @Event() syLibTaxDonationEmpty: EventEmitter<void>;

  /** Há documento para mostrar: a home mostra o link do rodapé. */
  @Event() syLibTaxDonationReady: EventEmitter<void>;

  /** "Falar com a captação": a home abre o formulário de parceiro institucional. */
  @Event() syLibTaxDonationContact: EventEmitter<void>;

  /** Link da faixa: a home leva o visitante até a seção. */
  @Event() syLibTaxDonationGoto: EventEmitter<void>;

  componentWillLoad() {
    return this.load();
  }

  componentDidUpdate() {
    if (this.viewerOpen && this.dialogEl && !this.dialogEl.open) {
      this.dialogEl.showModal();
      window.document.documentElement.style.overflow = 'hidden';
    }
  }

  disconnectedCallback() {
    window.document.documentElement.style.removeProperty('overflow');
  }

  private async load() {
    if (!isDocumentsApiConfigured()) {
      this.status = 'empty';
      this.syLibTaxDonationEmpty.emit();
      return;
    }

    this.status = 'loading';
    try {
      const [document] = await fetchDocuments();
      if (!document) {
        this.status = 'empty';
        this.syLibTaxDonationEmpty.emit();
        return;
      }
      this.document = document;
      this.status = 'ready';
      this.syLibTaxDonationReady.emit();
    } catch {
      /* Falhou: é um complemento da home, então a seção só não aparece */
      this.status = 'error';
      this.syLibTaxDonationEmpty.emit();
    }
  }

  private openViewer = (event: MouseEvent) => {
    if (!this.document) return;
    if (!canEmbedPdf()) {
      window.open(documentUrl(this.document), '_blank', 'noopener');
      return;
    }
    this.opener = event.currentTarget as HTMLElement;
    this.viewerOpen = true;
  };

  private closeViewer = () => this.dialogEl?.close();

  /* Esc, botão Fechar ou close() por script terminam aqui */
  private handleDialogClose = () => {
    this.viewerOpen = false;
    window.document.documentElement.style.removeProperty('overflow');
    this.opener?.focus();
  };

  /* Clique no fundo escuro (fora da caixa) fecha */
  private handleDialogClick = (event: MouseEvent) => {
    if (event.target === this.dialogEl) this.closeViewer();
  };

  private emitContact = () => this.syLibTaxDonationContact.emit();
  private emitGoto = () => this.syLibTaxDonationGoto.emit();

  private renderBanner(document: ArDocument) {
    const deadline = formatDeadline(document.deadline);
    return (
      <div class="banner" role="region" aria-label="Aviso: destinação do Imposto de Renda">
        <p class="banner-text">
          <span class="banner-icon" aria-hidden="true">
            {renderIcon('heart')}
          </span>
          <span class="banner-copy">
            <strong>Destine seu Imposto de Renda à ARAVE</strong>
            {deadline && <small>Empresas: até {deadline}</small>}
          </span>
        </p>
        <button type="button" class="banner-link" onClick={this.emitGoto}>
          Saiba como
        </button>
      </div>
    );
  }

  private renderHighlight = (highlight: string) => {
    const { title, text } = splitHighlight(highlight);
    return (
      <li key={highlight}>
        <span class="highlight-mark" aria-hidden="true"></span>
        <p>
          {title && <strong>{title}</strong>}
          {title && text ? ' ' : ''}
          {text}
        </p>
      </li>
    );
  };

  private renderSection(document: ArDocument) {
    const deadline = formatDeadline(document.deadline);
    const size = formatFileSize(document.size);
    return (
      <section class="tax-section" aria-labelledby="tax-title">
        <div class="container">
          <div class="tax-layout">
            <div class="tax-content">
              <span class="section-subtitle">Imposto de Renda</span>
              {deadline && <p class="deadline-badge">Empresas: destine até {deadline}</p>}
              <h2 class="section-title" id="tax-title" tabindex={-1}>
                {document.title}
              </h2>
              {document.summary && <p class="tax-summary">{document.summary}</p>}

              <div class="tax-actions">
                <sy-button color="primary" variant="filled" onClick={this.openViewer}>
                  Ver apresentação
                </sy-button>
                <sy-button color="primary" variant="outlined" onClick={this.emitContact}>
                  Falar com a captação
                </sy-button>
              </div>

              <a class="download-link" href={documentUrl(document, true)} download={document.fileName}>
                {renderIcon('download')}
                <span>Baixar PDF{size ? ` (${size})` : ''}</span>
              </a>
            </div>

            {document.highlights.length > 0 && (
              <ul class="tax-highlights">{document.highlights.map(this.renderHighlight)}</ul>
            )}
          </div>
        </div>
      </section>
    );
  }

  private renderViewer(document: ArDocument) {
    const url = documentUrl(document);
    return (
      <div class="viewer-shell">
        <header class="viewer-header">
          <h2 id="viewer-title">{document.title}</h2>
          <div class="viewer-tools">
            <a class="viewer-tool" href={documentUrl(document, true)} download={document.fileName}>
              {renderIcon('download')}
              <span>Baixar</span>
            </a>
            <button type="button" class="viewer-close" aria-label="Fechar" onClick={this.closeViewer}>
              {renderIcon('close')}
            </button>
          </div>
        </header>
        <iframe class="viewer-frame" src={url} title={document.title}>
          <a href={url} target="_blank" rel="noopener noreferrer">
            Abrir o PDF em uma nova aba
          </a>
        </iframe>
      </div>
    );
  }

  render() {
    const document = this.status === 'ready' ? this.document : undefined;
    if (!document) return <Host hidden></Host>;

    return (
      <Host>
        {this.variant === 'banner' ? this.renderBanner(document) : this.renderSection(document)}

        {this.variant === 'section' && (
          <dialog
            ref={(el) => (this.dialogEl = el)}
            class="viewer"
            aria-labelledby="viewer-title"
            onClose={this.handleDialogClose}
            onClick={this.handleDialogClick}
          >
            {this.viewerOpen && this.renderViewer(document)}
          </dialog>
        )}
      </Host>
    );
  }
}
