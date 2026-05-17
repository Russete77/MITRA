"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiCard } from "@/components/ui/KpiCard";
import { adminApi } from "@/lib/admin-api";
import { formatRelative } from "@/lib/utils";
import { AlertTriangle, TrendingDown, Users, Target, Plus, Send, X } from "lucide-react";
import toast from "react-hot-toast";

interface RiskMember {
  user_id: string;
  full_name: string;
  plan_name: string | null;
  last_checkin_at: string | null;
  days_since_last_checkin: number;
  churn_score: number;
}

interface ChurnOverview {
  at_risk_count: number;
  high_risk_count: number;
  churned_count: number;
  avg_score: number;
  risk_members: RiskMember[];
}

interface Campaign {
  id: string;
  name: string;
  trigger_type: string;
  risk_score_min: number;
  risk_score_max: number;
  message_title: string;
  message_body: string;
  offer_type: string | null;
  offer_value: string | null;
  status: string;
  sent_count: number;
  converted_count: number;
  created_at: string;
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 75 ? "text-red-600 bg-red-50" : score >= 50 ? "text-amber-600 bg-amber-50" : score >= 30 ? "text-yellow-600 bg-yellow-50" : "text-green-600 bg-green-50";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${color}`}>
      {score}
    </span>
  );
}

export default function ChurnPage() {
  const [overview, setOverview] = useState<ChurnOverview | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    message_title: "",
    message_body: "",
    risk_score_min: 50,
    risk_score_max: 100,
    offer_type: "",
    offer_value: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [overviewRes, campaignsRes] = await Promise.all([
      adminApi<ChurnOverview>("churn/overview"),
      adminApi<Campaign[]>("churn/campaigns"),
    ]);
    if (overviewRes.data) setOverview(overviewRes.data);
    if (campaignsRes.data) setCampaigns(campaignsRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreateCampaign = async () => {
    if (!formData.name || !formData.message_title || !formData.message_body) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }
    const { error } = await adminApi("churn/campaigns", {
      method: "POST",
      body: {
        ...formData,
        offer_type: formData.offer_type || null,
        offer_value: formData.offer_value || null,
      },
    });
    if (error) { toast.error(error); return; }
    toast.success("Campanha criada!");
    setShowModal(false);
    setFormData({ name: "", message_title: "", message_body: "", risk_score_min: 50, risk_score_max: 100, offer_type: "", offer_value: "" });
    fetchData();
  };

  const handleSendCampaign = async (campaignId: string) => {
    if (!confirm("Enviar campanha para todos os membros no range de risco?")) return;
    const { data, error } = await adminApi<{ targets_added: number }>(`churn/campaigns/${campaignId}/send`, { method: "POST" });
    if (error) { toast.error(error); return; }
    toast.success(`Campanha enviada para ${(data as any)?.targets_added ?? 0} membros`);
    fetchData();
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Retenção & Churn" />
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="kpi-card animate-pulse"><div className="h-8 bg-gray-100 rounded w-16" /></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Retenção & Churn"
        description="Prevenção de cancelamento e campanhas de retenção"
        actions={
          <button className="btn-primary flex items-center gap-2" onClick={() => setShowModal(true)}>
            <Plus size={16} /> Nova Campanha
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <KpiCard title="Em Risco (≥50)" value={overview?.at_risk_count ?? 0} icon={AlertTriangle} variant="warning" />
        <KpiCard title="Alto Risco (≥75)" value={overview?.high_risk_count ?? 0} icon={TrendingDown} variant="error" />
        <KpiCard title="Cancelaram (mês)" value={overview?.churned_count ?? 0} icon={Users} variant="error" />
        <KpiCard title="Score Médio" value={overview?.avg_score ?? 0} icon={Target} />
      </div>

      {/* Risk Members Table */}
      <div className="card mb-8">
        <h3 className="font-bold text-gray-900 mb-4">Membros em Risco</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="pb-2">Nome</th>
                <th className="pb-2">Plano</th>
                <th className="pb-2">Último Check-in</th>
                <th className="pb-2">Dias Inativo</th>
                <th className="pb-2">Score</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.risk_members ?? []).slice(0, 20).map((m) => (
                <tr key={m.user_id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-2 font-medium">{m.full_name}</td>
                  <td className="py-2 text-gray-500">{m.plan_name ?? "—"}</td>
                  <td className="py-2 text-gray-500">{m.last_checkin_at ? formatRelative(m.last_checkin_at) : "Nunca"}</td>
                  <td className="py-2">{m.days_since_last_checkin}d</td>
                  <td className="py-2"><ScoreBadge score={m.churn_score} /></td>
                </tr>
              ))}
              {(overview?.risk_members ?? []).length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-gray-400">Nenhum membro em risco</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campaigns */}
      <div className="card">
        <h3 className="font-bold text-gray-900 mb-4">Campanhas de Retenção</h3>
        <div className="space-y-3">
          {campaigns.length === 0 ? (
            <p className="text-gray-400 text-center py-8">Nenhuma campanha criada ainda.</p>
          ) : (
            campaigns.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-gray-500">
                    Score {c.risk_score_min}-{c.risk_score_max} · {c.offer_type ? `Oferta: ${c.offer_value}` : "Sem oferta"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-xs">
                    <p className="font-semibold">{c.sent_count} enviados</p>
                    <p className="text-green-600">{c.converted_count} convertidos</p>
                  </div>
                  <span className={c.status === "active" ? "badge-success" : c.status === "completed" ? "badge-default" : "badge-warning"}>
                    {c.status}
                  </span>
                  {c.status === "draft" && (
                    <button className="btn-primary text-xs px-2 py-1 flex items-center gap-1" onClick={() => handleSendCampaign(c.id)}>
                      <Send size={12} /> Enviar
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create Campaign Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Nova Campanha</h3>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700">Nome *</label>
                <input className="input w-full mt-1" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Ex: Resgate membros inativos" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Título da mensagem *</label>
                <input className="input w-full mt-1" value={formData.message_title} onChange={(e) => setFormData({ ...formData, message_title: e.target.value })} placeholder="Ex: Sentimos sua falta!" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Corpo da mensagem *</label>
                <textarea className="input w-full mt-1" rows={3} value={formData.message_body} onChange={(e) => setFormData({ ...formData, message_body: e.target.value })} placeholder="Ex: Volte a treinar e ganhe..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700">Score mínimo</label>
                  <input className="input w-full mt-1" type="number" min={0} max={100} value={formData.risk_score_min} onChange={(e) => setFormData({ ...formData, risk_score_min: +e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Score máximo</label>
                  <input className="input w-full mt-1" type="number" min={0} max={100} value={formData.risk_score_max} onChange={(e) => setFormData({ ...formData, risk_score_max: +e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700">Tipo de oferta</label>
                  <select className="input w-full mt-1" value={formData.offer_type} onChange={(e) => setFormData({ ...formData, offer_type: e.target.value })}>
                    <option value="">Nenhuma</option>
                    <option value="discount">Desconto</option>
                    <option value="free_days">Dias grátis</option>
                    <option value="personal_trainer">Personal Trainer</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Valor da oferta</label>
                  <input className="input w-full mt-1" value={formData.offer_value} onChange={(e) => setFormData({ ...formData, offer_value: e.target.value })} placeholder="Ex: 20%, 7 dias" />
                </div>
              </div>
              <button className="btn-primary w-full mt-2" onClick={handleCreateCampaign}>Criar Campanha</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
