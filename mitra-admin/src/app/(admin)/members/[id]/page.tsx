// ============================================================================
// MITRA Admin — Member Detail Page
// ============================================================================
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { adminApi } from "@/lib/admin-api";
import { formatCurrency, formatDate, formatDateTime, formatRelative } from "@/lib/utils";
import { STATUS_BADGE as IMPORTED_STATUS_BADGE } from "@/lib/constants";
import { ArrowLeft, ScanFace, Mail, Phone, CreditCard, Pause, Play, X, Edit } from "lucide-react";
import toast from "react-hot-toast";
import type { MemberDetail } from "@/types";

export default function MemberDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [member, setMember] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const handleSubscriptionAction = async (subscriptionId: string, action: string) => {
    setActionLoading(true);
    const { data, error } = await adminApi(`members/${params.id}/subscription`, {
      method: "POST",
      body: { action, subscription_id: subscriptionId },
    });
    setActionLoading(false);
    if (error) {
      toast.error(error);
    } else {
      toast.success(
        action === "pause" ? "Assinatura pausada" :
        action === "cancel" ? "Assinatura cancelada" :
        "Assinatura reativada"
      );
      // Refresh member data
      const { data: refreshed } = await adminApi<{ member: MemberDetail }>(`members/${params.id}`);
      if (refreshed?.member) setMember(refreshed.member);
    }
  };

  useEffect(() => {
    async function fetch() {
      const { data } = await adminApi<{ member: MemberDetail }>(
        `members/${params.id}`
      );
      if (data?.member) setMember(data.member);
      setLoading(false);
    }
    fetch();
  }, [params.id]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Carregando..." />
        <div className="animate-pulse space-y-4">
          <div className="card h-40" />
          <div className="card h-60" />
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div>
        <PageHeader title="Membro não encontrado" />
        <button className="btn-outline" onClick={() => router.back()}>
          Voltar
        </button>
      </div>
    );
  }

  const STATUS_BADGE = IMPORTED_STATUS_BADGE;

  return (
    <div>
      <PageHeader
        title={member.full_name ?? "Sem nome"}
        description={`Membro desde ${formatDate(member.created_at)}`}
        actions={
          <button
            className="btn-outline flex items-center gap-2"
            onClick={() => router.back()}
          >
            <ArrowLeft size={16} />
            Voltar
          </button>
        }
      />

      {/* Info Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="card lg:col-span-1">
          <div className="flex flex-col items-center text-center mb-4">
            <div className="w-20 h-20 rounded-full bg-mitra-primary/10 flex items-center justify-center text-3xl font-bold text-mitra-primary mb-3">
              {(member.full_name ?? "?").charAt(0)}
            </div>
            <h2 className="text-lg font-bold">{member.full_name ?? "Sem nome"}</h2>
            <span className={STATUS_BADGE[member.subscription_status ?? ""] ?? "badge-default"}>
              {member.subscription_status ?? "sem plano"}
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <Mail size={14} />
              {member.email}
            </div>
            {member.phone && (
              <div className="flex items-center gap-2 text-gray-600">
                <Phone size={14} />
                {member.phone}
              </div>
            )}
            <div className="flex items-center gap-2 text-gray-600">
              <ScanFace size={14} />
              {member.face_enrolled ? "Facial ativo" : "Sem cadastro facial"}
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <CreditCard size={14} />
              {member.plan_name ?? "Sem plano"}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t text-center">
            <div>
              <p className="text-xl font-bold text-mitra-primary">
                {member.total_checkins}
              </p>
              <p className="text-xs text-gray-500">Check-ins</p>
            </div>
            <div>
              <p className="text-xl font-bold text-mitra-primary">
                {member.current_streak}
              </p>
              <p className="text-xs text-gray-500">Sequência</p>
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">
                {member.last_checkin_at
                  ? formatRelative(member.last_checkin_at)
                  : "—"}
              </p>
              <p className="text-xs text-gray-500">Último</p>
            </div>
          </div>
        </div>

        {/* Assinaturas */}
        <div className="card lg:col-span-2">
          <h3 className="font-bold text-gray-900 mb-4">Assinaturas</h3>
          <div className="space-y-3">
            {(member.subscriptions ?? []).length === 0 ? (
              <p className="text-gray-400">Nenhuma assinatura.</p>
            ) : (
              (member.subscriptions ?? []).map((sub) => (
                <div key={sub.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                  <div>
                    <p className="font-medium">{sub.plan_name}</p>
                    <p className="text-xs text-gray-500">
                      {formatDate(sub.start_date)}
                      {sub.end_date ? ` — ${formatDate(sub.end_date)}` : " — em andamento"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={STATUS_BADGE[sub.status] ?? "badge-default"}>{sub.status}</span>
                    {sub.status === "active" && (
                      <>
                        <button
                          className="btn-outline text-xs px-2 py-1 flex items-center gap-1"
                          onClick={() => handleSubscriptionAction(sub.id, "pause")}
                          disabled={actionLoading}
                        >
                          <Pause size={12} /> Pausar
                        </button>
                        <button
                          className="btn-outline text-xs px-2 py-1 text-red-500 border-red-300 flex items-center gap-1"
                          onClick={() => {
                            if (confirm("Tem certeza que deseja cancelar esta assinatura?")) {
                              handleSubscriptionAction(sub.id, "cancel");
                            }
                          }}
                          disabled={actionLoading}
                        >
                          <X size={12} /> Cancelar
                        </button>
                      </>
                    )}
                    {(sub.status === "paused" || sub.status === "cancelled") && (
                      <button
                        className="btn-primary text-xs px-2 py-1 flex items-center gap-1"
                        onClick={() => handleSubscriptionAction(sub.id, "reactivate")}
                        disabled={actionLoading}
                      >
                        <Play size={12} /> Reativar
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Check-ins e Pagamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Últimos Check-ins */}
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Últimos Check-ins</h3>
          <div className="space-y-2">
            {(member.recent_checkins ?? []).length === 0 ? (
              <p className="text-gray-400">Nenhum check-in.</p>
            ) : (
              (member.recent_checkins ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">{c.gym_name}</p>
                    <p className="text-xs text-gray-400">
                      {formatDateTime(c.checked_in_at)}
                    </p>
                  </div>
                  {c.duration_minutes && (
                    <span className="text-sm text-gray-500">
                      {c.duration_minutes}min
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pagamentos */}
        <div className="card">
          <h3 className="font-bold text-gray-900 mb-4">Pagamentos</h3>
          <div className="space-y-2">
            {(member.payments ?? []).length === 0 ? (
              <p className="text-gray-400">Nenhum pagamento.</p>
            ) : (
              (member.payments ?? []).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {p.description ?? "Mensalidade"}
                    </p>
                    <p className="text-xs text-gray-400">
                      Venc. {formatDate(p.due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatCurrency(p.amount)}</p>
                    <span className={STATUS_BADGE[p.status] ?? "badge-default"}>
                      {p.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
