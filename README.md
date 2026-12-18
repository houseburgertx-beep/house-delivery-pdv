# House Delivery & PDV — Canal Próprio Integrado à Takeat

Sistema próprio de **vitrine de delivery**, **painel de pedidos (Kanban)** e **PDV rápido** (balcão/WhatsApp) para o **Grupo House**, integrado diretamente à API pública da Takeat via `POST /v1/orders/integration`.

## Como funciona o fluxo

1. **Cliente pede no seu site próprio** (`/<slug>`, ex: `/house190hamburgueria`) com seus preços, promoções, cupons, taxas por bairro e **pagamento na entrega** (dinheiro com troco, Pix na entrega, maquininha crédito/débito) — ou o operador lança pelo **PDV Rápido** (`/admin`).
2. **Backend recalcula tudo no servidor em centavos inteiros** (evitando erro `422 totals_mismatch`), garante idempotência (`Idempotency-Key`) e grava o pedido.
3. **Disparo automático para a Takeat (`POST /v1/orders/integration`)** com `channel_tag` (`site-proprio` ou `pdv-proprio`). A Takeat recebe no painel, imprime na cozinha, joga no KDS, baixa estoque e registra no caixa/fiscal.
4. **Webhook de retorno (`/api/takeat/webhook`)** recebe `order.status.changed` da Takeat e atualiza o status no painel e na página de acompanhamento do cliente (`/pedido/<CODIGO>`).

## Rodando localmente

```bash
npm install
cp .env.example .env
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

Acesse:
- **Vitrine própria:** http://localhost:3000/house190hamburgueria
- **Painel Admin + Kanban + PDV:** http://localhost:3000/admin

## Conectando à Takeat real

Por padrão o projeto roda em **Modo Simulado (`TAKEAT_MOCK_MODE="true"`)** para você testar todo o fluxo e inspecionar o JSON exato no painel sem enviar pedidos reais.

Para ativar o envio real:
1. No portal [AI Builders](https://ai-builders.takeat.app), crie uma API Key da loja inteira com os escopos:
   - `orders:integration:create`
   - `menu:read`
   - `payment-methods:read`
   - `orders:read`
2. Preencha no `.env`:
   ```env
   TAKEAT_API_KEY="tk_live_..."
   TAKEAT_RESTAURANT_ID="SEU_RESTAURANT_ID"
   TAKEAT_MOCK_MODE="false"
   ```
3. No painel (`/admin` → aba **Cardápio & Takeat**), confira o `Takeat Product ID` ou `Código PDV` (`external_code`) de cada produto.
4. Cadastre `https://SEU-DOMINIO/api/takeat/webhook` no portal da Takeat para receber atualizações de status.
