import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface CreateTaskParams {
  title: string;
  description: string;
  iceScore?: number;
  dueDate?: string;
}

export function useTasks() {
  const { currentAccount } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();

  const createTaskMutation = useMutation({
    mutationFn: async ({ title, description, iceScore, dueDate }: CreateTaskParams) => {
      if (!currentAccount?.id) throw new Error("Nenhuma conta selecionada");

      const { data, error } = await supabase
        .from("tasks")
        .insert({
          account_id: currentAccount.id,
          created_by: appUser?.id,
          title,
          description,
          ice_score: iceScore,
          due_date: dueDate,
          status: "open",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Tarefa criada com sucesso!");
    },
    onError: (error) => {
      console.error("Error creating task:", error);
      toast.error("Erro ao criar tarefa");
    },
  });

  return {
    createTask: createTaskMutation.mutate,
    createTaskAsync: createTaskMutation.mutateAsync,
    isCreating: createTaskMutation.isPending,
  };
}
