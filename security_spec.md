# Especificação de Segurança — Maré Archive

## Invariantes de Dados
1. **Isolamento de PII**: Perfis em `/users/{userId}` (`email`, `displayName`) são acessíveis apenas pelo próprio dono (`uid == userId`) ou por administradores verificados.
2. **Controle Administrativo (RBAC)**: Somente administradores com `email_verified == true` (presentes em `/admins/{uid}` ou no e-mail administrador inicial `guilherme.pavao99@gmail.com` verificado) podem criar, atualizar ou remover marcas, categorias, produtos, variantes, lojas, fontes de dados, ofertas, históricos e evidências.
3. **Confiabilidade de Oferta no Banco**: Uma oferta em `/offers/{offerId}` só pode ter `confidenceStatus == 'confirmed'` se possuir um `variantId` não vazio apontando para um documento existente em `/variants/{variantId}`.
4. **Identificadores e Atributos Separados**: `sku`, `mpn`, `gtinEan` e `brandInternalRef` são campos independentes em `/variants/{variantId}`; `size`, `color` e `printName` também são campos distintos.
5. **Histórico e Evidência Imutáveis**: Registros em `/priceHistory`, `/availabilityHistory` e `/matchEvidences` não permitem edição comum por não-administradores e preservam `createdAt`, `createdBy` e vínculos originais.
6. **Segurança de URLs**: Campos de URL (`offerUrl`, `officialWebsite`, `officialUrl`, `allowedBaseUrl`, `authorizedImageUrl`) só aceitam `http://` ou `https://`, bloqueando `javascript:` e `data:`.
7. **Integridade Temporal**: `createdAt` e `updatedAt` são estritamente validados contra `request.time`.

## Os 12 Payloads Maliciosos ("Dirty Dozen")
1. **Shadow Update em Produto**: Enviar `status: 'active'` junto com campo fantasma `isFeatured: true` -> rejeitado por `hasOnly`.
2. **Email Spoofing de Admin**: Token com e-mail de admin, porém `email_verified: false` -> rejeitado por `email_verified == true`.
3. **Auto-promoção para Admin**: Usuário autenticado escrevendo em `/admins/{proprioUid}` -> rejeitado (`allow write: if false`).
4. **Leitura de PII de Terceiro**: Usuário A tentando `get` ou `list` em `/users/{usuarioB}` -> rejeitado por `isOwner`.
5. **Oferta Confirmada Órfã**: Criar oferta com `confidenceStatus: 'confirmed'` e `variantId: ''` -> rejeitado pela invariante de variante obrigatória.
6. **Oferta Confirmada com Variante Inexistente**: `confidenceStatus: 'confirmed'` e `variantId: 'variante-que-nao-existe'` -> rejeitado por `exists(...)`.
7. **ID Poisoning**: Criar documento em `/brands/{idComMaisDe128Chars}` -> rejeitado por `isValidId`.
8. **XSS em Link de Oferta**: Criar oferta com `offerUrl: 'javascript:alert(1)'` -> rejeitado por regex `^https?://`.
9. **Adulteração de `createdBy`**: Admin ou usuário gravando `createdBy` diferente de `request.auth.uid` -> rejeitado por integridade de identidade.
10. **Falsificação de Timestamp**: Enviar `createdAt` no passado/futuro diferente de `request.time` -> rejeitado por `incoming().createdAt == request.time`.
11. **Value Poisoning em Preço**: Criar oferta com `priceCents: -100` ou string `"199"` -> rejeitado por `is int && >= 0`.
12. **Sobrescrita de Campo Imutável**: Atualizar `productId` ou `createdAt` em `/offers/{id}` -> rejeitado por imutabilidade e `affectedKeys().hasOnly(...)`.
