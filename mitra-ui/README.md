# MITRA Academia - Design System

Biblioteca compartilhada de componentes React Native e design system para a plataforma MITRA Academia. Fornece componentes reutilizáveis e tokens de design consistentes entre o app mobile e admin.

## Componentes Disponíveis

- **Alert** - Alertas contextuais
- **Avatar** - Avatares de usuário
- **Badge** - Badges informativos
- **Button** - Botões variados
- **Card** - Contêineres de conteúdo
- **CheckinCard** - Card especializado para check-in
- **Divider** - Divisores
- **Header** - Cabeçalho
- **Input** - Campos de entrada
- **Modal** - Modais
- **OccupancyBar** - Barra de ocupação
- **PlanCard** - Card para planos
- **Skeleton** - Placeholder de carregamento
- **Stack** - Container flexível
- **StatusBadge** - Badge de status
- **Toast** - Notificações toast
- **Typography** - Componentes de texto

## Design Tokens

- **Colors** - Paleta de cores
- **Typography** - Escalas tipográficas
- **Spacing** - Sistema de espaçamento
- **Borders** - Estilos de borda
- **Shadows** - Efeitos de sombra

## Como Usar

```typescript
import { Button, Card, Typography } from '@mitra/ui';

export default function MyComponent() {
  return (
    <Card>
      <Typography variant="title">Meu Componente</Typography>
      <Button>Clique aqui</Button>
    </Card>
  );
}
```

## Adicionar Novo Componente

1. Criar diretório: `src/components/NovoComponente/`
2. Criar arquivo: `NovoComponente.tsx`
3. Criar arquivo: `index.ts` exportando o componente
4. Adicionar export em `src/index.ts`

## Verificação de Tipos

```bash
npm run typecheck
```

## Linting

```bash
npm run lint
```
