# Guia de Segurança - Resoluções de Erros Comuns

## 1. Autorização por Role em Routers (IDOR Prevention)

### Problema
Procedures usavam `protectedProcedure` sem verificar se o utilizador tinha permissão para aceder ao recurso. Qualquer utilizador autenticado podia ver dados de outros utilizadores.

### Solução
- Usar `adminProcedure` para operações de criação/eliminação de médicos e pacientes.
- Usar `staffProcedure` para criação de consultas e prontuários.
- Usar `protectedProcedure` + verificação de `canAccessPatientData()` para leitura de dados de pacientes.
- Filtrar queries por `linkedPatientId`/`linkedDoctorId` para pacientes e médicos.

### Padrão a seguir
```typescript
// Leitura de dados de paciente
getById: protectedProcedure
  .input(z.object({ id: z.number() }))
  .query(async ({ ctx, input }) => {
    if (!ctx.user || !canAccessPatientData(ctx.user, input.id)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Acesso negado" });
    }
    // ... query
  }),

// Criação (apenas staff)
create: staffProcedure.mutation(...),

// Eliminação (apenas admin)
delete: adminProcedure.mutation(...),
```

## 2. Validação de Conflito de Horário

### Problema
Consulta criada sem verificar se o médico já tinha consulta no mesmo horário.

### Solução
Chamar `checkAppointmentConflict(doctorId, date, time)` antes de inserir. Lançar erro se conflito existir.

## 3. Soft Delete

### Problema
Pacientes "removidos" continuavam a aparecer na listagem.

### Solução
- `delete` faz `set({ isActive: false })` em vez de `delete()`.
- `list` filtra `where(eq(patients.isActive, true))`.

## 4. Validação de Segredo JWT em Produção

### Problema
Se `JWT_SECRET` não estiver definido em produção, o sistema usa um segredo vazio ou fraco.

### Solução
Lançar erro no arranque se `JWT_SECRET` não estiver definido ou tiver menos de 32 caracteres em produção:
```typescript
if (!isDev) {
  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error("JWT_SECRET deve estar definido e ter pelo menos 32 caracteres em produção");
  }
}
```

## 5. Ocultação de Stack Traces em Produção

### Problema
ErrorBoundary exibia stack trace completo ao utilizador.

### Solução
Usar `import.meta.env.DEV` para mostrar stack trace apenas em desenvolvimento:
```typescript
{isDev && this.state.error?.stack && (
  <div>...stack trace...</div>
)}
```

## 6. Cookies Seguros em Produção

### Problema
Cookies usavam `SameSite=Lax` em produção, oferecendo proteção CSRF insuficiente.

### Solução
Usar `SameSite=Strict` em produção:
```typescript
if (process.env.NODE_ENV === "production") {
  return { sameSite: "strict", secure: true, httpOnly: true, path: "/" };
}
```

## 7. Graceful Shutdown

### Problema
Servidor não tratava sinais `SIGTERM`/`SIGINT`, cortando conexões abruptamente.

### Solução
Adicionar handler para fechar servidor gracefully:
```typescript
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
```

## 8. Health Check com Verificação de DB

### Problema
Health check não verificava conectividade com banco de dados.

### Solução
Adicionar `db.execute(sql\`SELECT 1\`)` no health check e retornar status da DB.

## 9. Build de Produção Inclui Servidor

### Problema
Build apenas compilava frontend, servidor não era compilado.

### Solução
Adicionar esbuild ao build script:
```json
"build": "vite build && esbuild server/_core/index.ts --bundle --platform=node --format=esm --outdir=dist --external:./vite"
```

## 10. CORS em Produção

### Problema
Em desenvolvimento, `origin: true` permitia qualquer origem.

### Solução
Definir lista explícita de origens permitidas em produção via `ALLOWED_ORIGINS`.

## Checklist de Deploy

- [ ] Definir `JWT_SECRET` (min 32 caracteres)
- [ ] Definir `DATABASE_URL`
- [ ] Definir `ALLOWED_ORIGINS`
- [ ] Executar `pnpm db:push` para aplicar migrations
- [ ] Executar `pnpm build`
- [ ] Verificar health check em `/api/trpc/system.health`
- [ ] Desativar `DEV_AUTH_BYPASS` e `VITE_DEV_LOGIN`
- [ ] Verificar que stack traces não são expostos
- [ ] Testar autorização por role
