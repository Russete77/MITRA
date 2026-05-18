# MITRA — Design Reference (fonte visual oficial, 96 telas)

Screenshots do design gerado pelo usuário. **Fonte de verdade visual** para implementar as telas.
Cada PNG é uma linha de mockups de telefone; uma imagem contém várias telas (numeradas no topo de cada mockup).

| Arquivo | Telas (nº · nome) |
|---|---|
| `1.png` | 07 Home/Dashboard · 08 Check-in QR · 09 Check-in sucesso · 10 Treinos catálogo |
| `2.png` | 11 Treino em execução · 12 Treino finalizado |
| `3.png` | 13 Aulas agenda · 14 Aula detalhe + bike · 15 Progresso & PRs |
| `4.png` | 16 Chat com coach · 17 Comunidade feed |
| `5.png` | 18 Planos ("Treina sem compromisso") · 19 Pagamento · 20 Perfil |
| `6.png` | 23 Mapa de unidades · 24 Unidade detalhe |
| `7.png` | 25 Anamnese/saúde · 26 Treino detalhe (antes) · 27 Biblioteca 480 exercícios · 28 Recuperar senha |
| `8.png` | 29 Notificações · 30 Pagamentos histórico · 31 Configurações |
| `9.png` | 38 Indicar/Day pass · 39 Agendar personal (BLACK) · 40 Plano nutricional (BLACK) |
| `10.png` | 41 Empty states + erros |
| `11.png` | 49 Coach lista de chamada · 50 Coach correção de vídeo · 51 Aluno avaliar aula/coach |
| `12.png` | 52 Cancelar plano + retenção · 53 Pausar plano · 54 Day pass (convidado) · 55 Suporte/FAQ |
| `13.png` | 56 Termos & Política · 57 Detalhe de PR |
| `14.png` | 58 Stories (full-screen) · 59 Loading/Skeleton · 60 Push notification (lock) |
| `15.png` | 67 Cadastro facial Control iD · 68 Check-in facial (catraca) · 69 Permissões iOS · 70 Verificar SMS |
| `16.png` | 71 Escolher unidade home |
| `17.png` | 72 Editar perfil · 73 Mudar plano (upgrade) · 74 Histórico de check-ins · 75 Sessão de treino executado |
| `18.png` | 76 Recibo de pagamento · 77 Perfil público de outro aluno · 78 Histórico de carga (1 exerc) · 79 Excluir conta |
| `19.png` | 80 Drafts IA pendentes · 81 Revisar draft IA · 82 Alertas IA · 83 Notas do aluno (coach) |
| `20.png` | 84 Fila de correções (coach) |
| `21.png` | 85 Avaliações recebidas · 86 Disponibilidade/agenda · 87 Stats próprios · 88 Comissão/pagamento (coach) |
| `22.png` | 89 Editar perfil instructor |

## Sub-fase AA1 (Treino completo) — telas-fonte
- **10** (`1.png`) Treinos catálogo → re-skin `(tabs)/workout.tsx`
- **26** (`7.png`) Treino detalhe "antes" → WorkoutDetail
- **11** (`2.png`) Treino em execução → WorkoutLive
- **12** (`2.png`) Treino finalizado → WorkoutComplete
- **75** (`17.png`) Sessão de treino executado (histórico read-only) → WorkoutSession
- **27** (`7.png`) Biblioteca 480 exercícios → ExerciseLib
- **78** (`18.png`) Histórico de carga (1 exerc) → ExerciseHistory
- **57** (`13.png`) Detalhe de PR → PRDetail
