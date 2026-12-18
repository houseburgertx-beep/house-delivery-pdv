# Notas da Integração Takeat (`POST /v1/orders/integration`)

## Checklist de produção

1. **Credencial nova no AI Builders:**
   - Escopos obrigatórios: `orders:integration:create`, `menu:read`, `payment-methods:read`, `orders:read`.
   - Credencial da loja inteira (não restrita a marca).
2. **Tokens OAuth (15 minutos):**
   - Implementado em `src/lib/takeat.ts` (`getTakeatAccessToken`) com cache no banco (`TakeatTokenCache`) e renovação automática via `refresh_token`.
3. **Mapeamento de produtos:**
   - Todo item precisa de `takeatProductId` (`product_id`) ou `externalCode` (`external_code`).
   - Produtos vendidos por peso não são aceitos pela rota.
4. **Conferência de centavos:**
   - `sum(items) + delivery_fee + additional_fee - discounts === order_amount`
   - `sum(payments) === order_amount`
   - Todo cálculo é feito em centavos inteiros no servidor (`src/lib/pricing.ts`).
5. **Idempotência:**
   - Header `Idempotency-Key` único por pedido + `order_id` único (`H190-1001`, ...).
6. **Webhook de status:**
   - Endpoint pronto em `POST /api/takeat/webhook` para `order.status.changed`.
