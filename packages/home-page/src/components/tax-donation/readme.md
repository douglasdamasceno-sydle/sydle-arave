# sy-lib-tax-donation



<!-- Auto Generated Below -->


## Overview

"Destine seu Imposto de Renda": seção da home e faixa de aviso do topo, as duas alimentadas pelo documento
publicado na classe "Documento" do SYDLE ONE (apresentação em PDF, prazo e destaques).

## Properties

| Property  | Attribute | Description                                                                   | Type                    | Default     |
| --------- | --------- | ----------------------------------------------------------------------------- | ----------------------- | ----------- |
| `variant` | `variant` | "section" é a seção completa; "banner" é só a faixa de aviso do topo da home. | `"banner" \| "section"` | `'section'` |


## Events

| Event                     | Description                                                                                 | Type                |
| ------------------------- | ------------------------------------------------------------------------------------------- | ------------------- |
| `syLibTaxDonationContact` | "Falar com a captação": a home abre o formulário de parceiro institucional.                 | `CustomEvent<void>` |
| `syLibTaxDonationEmpty`   | Não há documento publicado e dentro do prazo: a home esconde seção, faixa e link do rodapé. | `CustomEvent<void>` |
| `syLibTaxDonationGoto`    | Link da faixa: a home leva o visitante até a seção.                                         | `CustomEvent<void>` |
| `syLibTaxDonationReady`   | Há documento para mostrar: a home mostra o link do rodapé.                                  | `CustomEvent<void>` |


## Dependencies

### Used by

 - [sy-lib-home](../home)

### Graph
```mermaid
graph TD;
  sy-lib-home --> sy-lib-tax-donation
  style sy-lib-tax-donation fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
