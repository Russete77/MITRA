# MITRA Academia - Admin Dashboard

Painel administrativo para gerentes de academia. Oferece visão consolidada de KPIs, gestão de membros, análise financeira, templates de treino, analytics avançadas e monitoramento de dispositivos.

## Stack Tecnológico

- **Next.js**: ^15.3.0
- **React**: 19.2.0
- **TypeScript**: ~5.9.2
- **TailwindCSS**: ^3.4.0
- **Chart.js**: ^4.4.0
- **Supabase**: ^2.99.1
- **Lucide React**: ^0.460.0

## Estrutura do Projeto

```
mitra-admin/
├── src/
│   ├── app/
│   │   └── (admin)/...    # Páginas do painel
│   ├── components/        # Componentes React
│   ├── hooks/             # Hooks customizados
│   ├── lib/               # Utilitários e configurações
│   └── types/             # Tipos TypeScript
├── public/                # Arquivos estáticos
└── package.json
```

## Como Executar

```bash
# Instalar dependências
npm install

# Desenvolvimento (porta 3001)
npm run dev

# Build
npm run build

# Produção
npm start
```

## Variáveis de Ambiente

Criar arquivo `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=sua_url_supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua_chave_anonima
```

## Testes

```bash
npm run test
```

## Verificação de Tipos

```bash
npm run typecheck
```

## Linting

```bash
npm run lint
```
