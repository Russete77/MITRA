# MITRA Academia - App Mobile

Aplicativo mobile nativo para membros de academia MITRA Academia. Permite check-in, visualização de treinos, monitoramento em tempo real da ocupação da academia, agendamento de aulas e acompanhamento de progressão.

## Stack Tecnológico

- **Expo**: ~55.0.6
- **React Native**: 0.83.2
- **React**: 19.2.0
- **TypeScript**: ~5.9.2
- **Supabase**: ^2.99.1
- **expo-router**: ~55.0.5
- **date-fns**: ^4.1.0

## Estrutura do Projeto

```
mitra-app/
├── app/                    # Telas e rotas (expo-router)
├── src/
│   ├── components/         # Componentes reutilizáveis
│   ├── hooks/              # Hooks customizados
│   ├── lib/                # Utilitários e configurações
│   ├── providers/          # Context providers
│   ├── types/              # Tipos TypeScript
│   ├── utils/              # Funções auxiliares
│   ├── services/           # Serviços (API, Supabase)
│   └── constants/          # Constantes da aplicação
└── package.json
```

## Como Executar

```bash
# Instalar dependências
npm install

# Iniciar desenvolvimento
npm run dev

# Android
npm run android

# iOS
npm run ios

# Web
npm run web
```

## Variáveis de Ambiente

Criar arquivo `.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=sua_url_supabase
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua_chave_anonima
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

## Limpeza

```bash
npm run clean
```
