# MITRA Academia - Shared Types

Pacote de tipos TypeScript compartilhados - fonte única de verdade para todas as definições de tipos da plataforma MITRA. Fornece tipos para entidades de banco de dados, enums, respostas de API e tipos específicos de views.

## Como Usar

Adicionar ao `package.json`:

```json
{
  "dependencies": {
    "@mitra/types": "*"
  }
}
```

Importar tipos:

```typescript
import type { User, Gym, Workout, CheckIn } from '@mitra/types';
```

## O Que Está Incluído

- **Entidades de Banco de Dados** - User, Gym, Member, Workout, CheckIn, etc.
- **Enums** - MembershipStatus, ExerciseType, CheckInStatus, etc.
- **Tipos de Resposta API** - Estruturas padronizadas
- **Tipos Admin** - Dashboard, KPIs, Analytics
- **Tipos App** - Telas, componentes, context
- **Tipos Control ID** - Integração com Control ID

## Mantendo Sincronizado

O backend Deno mantém sua própria cópia de tipos. Alterações estruturais no banco de dados devem ser sincronizadas entre:

- Backend Deno (`types/`)
- `mitra-types` (este pacote)

Verificar documentação do backend para procedimento de sincronização.

## Verificação de Tipos

```bash
npm run typecheck
```
