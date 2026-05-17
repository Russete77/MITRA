// ============================================================================
// MITRA App — Offline Mutation Queue
// ============================================================================
// Fila de mutações para processamento quando offline
// Persiste em AsyncStorage e processa quando conectado
// ============================================================================

import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, type ApiOptions } from "./api";

export interface QueuedMutation {
  id: string;
  timestamp: number;
  /** Path do app-api, ex.: "workouts/sessions" */
  functionName: string;
  options?: ApiOptions;
  retries: number;
  lastError?: string;
}

const QUEUE_STORAGE_KEY = "@mitra_offline_queue";
const MAX_RETRIES = 3;

class OfflineQueue {
  private queue: QueuedMutation[] = [];
  private isProcessing = false;
  private subscribers: Set<(queue: QueuedMutation[]) => void> = new Set();

  /**
   * Inicializa a fila carregando do AsyncStorage
   */
  async initialize(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      if (stored) {
        this.queue = JSON.parse(stored);
        console.log(`[OfflineQueue] Carregadas ${this.queue.length} mutações pendentes`);
      }
    } catch (error) {
      console.error("[OfflineQueue] Erro ao carregar fila:", error);
      this.queue = [];
    }
  }

  /**
   * Adiciona uma mutação à fila
   */
  async enqueue(
    functionName: string,
    options?: ApiOptions
  ): Promise<string> {
    const mutation: QueuedMutation = {
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      functionName,
      options,
      retries: 0,
    };

    this.queue.push(mutation);
    await this.persist();
    this.notifySubscribers();

    console.log(`[OfflineQueue] Mutação enfileirada: ${functionName}`, mutation.id);

    return mutation.id;
  }

  /**
   * Processa a fila de mutações pendentes
   */
  async process(): Promise<{ success: number; failed: number }> {
    if (this.isProcessing || this.queue.length === 0) {
      return { success: 0, failed: 0 };
    }

    this.isProcessing = true;
    let success = 0;
    let failed = 0;

    console.log(`[OfflineQueue] Processando ${this.queue.length} mutações pendentes`);

    const toProcess = [...this.queue];

    for (const mutation of toProcess) {
      try {
        const result = await api(mutation.functionName, mutation.options);

        if (result.error) {
          mutation.retries++;
          mutation.lastError = result.error;

          if (mutation.retries >= MAX_RETRIES) {
            console.warn(
              `[OfflineQueue] Mutação ${mutation.id} descartada após ${MAX_RETRIES} tentativas:`,
              result.error
            );
            this.queue = this.queue.filter((m) => m.id !== mutation.id);
            failed++;
          }
        } else {
          // Sucesso
          console.log(`[OfflineQueue] Mutação ${mutation.id} processada com sucesso`);
          this.queue = this.queue.filter((m) => m.id !== mutation.id);
          success++;
        }
      } catch (error) {
        mutation.retries++;
        mutation.lastError = error instanceof Error ? error.message : "Erro desconhecido";

        if (mutation.retries >= MAX_RETRIES) {
          console.warn(
            `[OfflineQueue] Mutação ${mutation.id} descartada após ${MAX_RETRIES} tentativas`
          );
          this.queue = this.queue.filter((m) => m.id !== mutation.id);
          failed++;
        }
      }
    }

    await this.persist();
    this.notifySubscribers();
    this.isProcessing = false;

    console.log(
      `[OfflineQueue] Processamento concluído: ${success} sucesso, ${failed} falhadas`
    );

    return { success, failed };
  }

  /**
   * Obtém o comprimento da fila
   */
  getLength(): number {
    return this.queue.length;
  }

  /**
   * Obtém a fila completa
   */
  getQueue(): QueuedMutation[] {
    return [...this.queue];
  }

  /**
   * Limpa a fila (útil para logout)
   */
  async clear(): Promise<void> {
    this.queue = [];
    await AsyncStorage.removeItem(QUEUE_STORAGE_KEY);
    this.notifySubscribers();
    console.log("[OfflineQueue] Fila limpa");
  }

  /**
   * Subscreve a mudanças na fila
   */
  subscribe(callback: (queue: QueuedMutation[]) => void): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  /**
   * Persiste a fila no AsyncStorage
   */
  private async persist(): Promise<void> {
    try {
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
    } catch (error) {
      console.error("[OfflineQueue] Erro ao persistir fila:", error);
    }
  }

  /**
   * Notifica subscribers sobre mudanças na fila
   */
  private notifySubscribers(): void {
    this.subscribers.forEach((cb) => cb([...this.queue]));
  }
}

// Instância singleton
let queueInstance: OfflineQueue | null = null;

/**
 * Obtém a instância singleton da fila
 */
export function getOfflineQueue(): OfflineQueue {
  if (!queueInstance) {
    queueInstance = new OfflineQueue();
  }
  return queueInstance;
}

/**
 * Inicializa a fila (deve ser chamado ao iniciar a app)
 */
export async function initializeOfflineQueue(): Promise<void> {
  const queue = getOfflineQueue();
  await queue.initialize();
}

/**
 * Processa a fila quando volta online
 */
export async function processOfflineQueue(): Promise<void> {
  const queue = getOfflineQueue();
  await queue.process();
}
