import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";

export interface SimulatorInputs {
  investimento: number;
  cps: number;
  conversao: number;
  ticket: number;
  aprovacao: number;
}

export interface SimulatorOutputs {
  sessoes: number;
  pedidosPagos: number;
  pedidosAprovados: number;
  faturamento: number;
  roas: number;
  cac: number;
}

export interface SavedScenario {
  id: string;
  name: string;
  inputs: SimulatorInputs;
  outputs: SimulatorOutputs;
  created_at: string;
}

const DEFAULT_INPUTS: SimulatorInputs = {
  investimento: 10000,
  cps: 2.5,
  conversao: 2.0,
  ticket: 250,
  aprovacao: 85,
};

export function useProjectionSimulator() {
  const { currentAccount } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();
  const [inputs, setInputs] = useState<SimulatorInputs>(DEFAULT_INPUTS);

  // Calculate outputs based on inputs
  const outputs = useMemo<SimulatorOutputs>(() => {
    const { investimento, cps, conversao, ticket, aprovacao } = inputs;

    // sessoes = investimento / cps
    const sessoes = cps > 0 ? investimento / cps : 0;

    // pedidosPagos = sessoes * (conversao / 100)
    const pedidosPagos = sessoes * (conversao / 100);

    // pedidosAprovados = pedidosPagos * (aprovacao / 100)
    const pedidosAprovados = pedidosPagos * (aprovacao / 100);

    // faturamento = pedidosAprovados * ticket
    const faturamento = pedidosAprovados * ticket;

    // roas = faturamento / investimento
    const roas = investimento > 0 ? faturamento / investimento : 0;

    // cac = investimento / pedidosAprovados
    const cac = pedidosAprovados > 0 ? investimento / pedidosAprovados : 0;

    return {
      sessoes: Math.round(sessoes),
      pedidosPagos: Math.round(pedidosPagos),
      pedidosAprovados: Math.round(pedidosAprovados),
      faturamento: Math.round(faturamento * 100) / 100,
      roas: Math.round(roas * 100) / 100,
      cac: Math.round(cac * 100) / 100,
    };
  }, [inputs]);

  // Fetch saved scenarios
  const scenariosQuery = useQuery({
    queryKey: ["projection-scenarios", currentAccount?.id],
    queryFn: async (): Promise<SavedScenario[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("projection_scenarios")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((s) => ({
        id: s.id,
        name: s.name,
        inputs: s.inputs as unknown as SimulatorInputs,
        outputs: s.outputs as unknown as SimulatorOutputs,
        created_at: s.created_at || "",
      }));
    },
    enabled: !!currentAccount?.id,
  });

  // Save scenario mutation
  const saveMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const insertData = {
        account_id: currentAccount.id,
        created_by: appUser?.id || null,
        name,
        inputs: JSON.parse(JSON.stringify(inputs)),
        outputs: JSON.parse(JSON.stringify(outputs)),
      };

      const { error } = await supabase.from("projection_scenarios").insert([insertData]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projection-scenarios", currentAccount?.id] });
    },
  });

  // Delete scenario mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("projection_scenarios").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projection-scenarios", currentAccount?.id] });
    },
  });

  // Load a saved scenario
  const loadScenario = (scenario: SavedScenario) => {
    setInputs(scenario.inputs);
  };

  // Reset to defaults
  const resetInputs = () => {
    setInputs(DEFAULT_INPUTS);
  };

  // Update a single input
  const updateInput = <K extends keyof SimulatorInputs>(key: K, value: SimulatorInputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  return {
    inputs,
    outputs,
    setInputs,
    updateInput,
    resetInputs,
    loadScenario,
    scenarios: scenariosQuery.data || [],
    isLoadingScenarios: scenariosQuery.isLoading,
    saveScenario: saveMutation.mutate,
    isSaving: saveMutation.isPending,
    deleteScenario: deleteMutation.mutate,
    isDeleting: deleteMutation.isPending,
  };
}
