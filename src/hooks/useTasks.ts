import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export type TaskStatus = "backlog" | "in_progress" | "review" | "done";

export interface Task {
  id: string;
  account_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  ice_score: number | null;
  due_date: string | null;
  created_by: string | null;
  created_at: string | null;
}

interface CreateTaskParams {
  title: string;
  description?: string;
  iceScore?: number;
  dueDate?: string;
  status?: TaskStatus;
}

interface UpdateTaskParams {
  id: string;
  title?: string;
  description?: string;
  status?: TaskStatus;
  iceScore?: number;
  dueDate?: string;
}

export function useTasks() {
  const { currentAccount } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = ["tasks", currentAccount?.id];

  // Fetch all tasks for current account
  const { data: tasks = [], isLoading, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Map the status to our TaskStatus type (handle legacy "open" status)
      return (data || []).map(task => ({
        ...task,
        status: mapStatus(task.status),
      })) as Task[];
    },
    enabled: !!currentAccount?.id,
  });

  // Helper to map legacy status values
  const mapStatus = (status: string | null): TaskStatus => {
    if (status === "open" || status === "backlog" || !status) return "backlog";
    if (status === "in_progress") return "in_progress";
    if (status === "review") return "review";
    if (status === "done" || status === "closed") return "done";
    return "backlog";
  };

  // Create task mutation
  const createTaskMutation = useMutation({
    mutationFn: async ({ title, description, iceScore, dueDate, status = "backlog" }: CreateTaskParams) => {
      if (!currentAccount?.id) throw new Error("Nenhuma conta selecionada");

      const { data, error } = await supabase
        .from("tasks")
        .insert({
          account_id: currentAccount.id,
          created_by: appUser?.id,
          title,
          description: description || null,
          ice_score: iceScore || null,
          due_date: dueDate || null,
          status,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success("Tarefa criada!");
    },
    onError: (error) => {
      console.error("Error creating task:", error);
      toast.error("Erro ao criar tarefa");
    },
  });

  // Update task mutation
  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, title, description, status, iceScore, dueDate }: UpdateTaskParams) => {
      const updates: Record<string, any> = {};
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (status !== undefined) updates.status = status;
      if (iceScore !== undefined) updates.ice_score = iceScore;
      if (dueDate !== undefined) updates.due_date = dueDate;

      const { data, error } = await supabase
        .from("tasks")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error("Error updating task:", error);
      toast.error("Erro ao atualizar tarefa");
    },
  });

  // Delete task mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success("Tarefa removida!");
    },
    onError: (error) => {
      console.error("Error deleting task:", error);
      toast.error("Erro ao remover tarefa");
    },
  });

  // Update task status (optimistic for drag-and-drop)
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) => {
      const { error } = await supabase
        .from("tasks")
        .update({ status })
        .eq("id", id);

      if (error) throw error;
    },
    onMutate: async ({ id, status }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previousTasks = queryClient.getQueryData<Task[]>(queryKey);

      // Optimistically update to the new value
      queryClient.setQueryData<Task[]>(queryKey, (old) =>
        old?.map((task) =>
          task.id === id ? { ...task, status } : task
        ) || []
      );

      return { previousTasks };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Erro ao mover tarefa");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  // Group tasks by status
  const tasksByStatus = {
    backlog: tasks.filter((t) => t.status === "backlog"),
    in_progress: tasks.filter((t) => t.status === "in_progress"),
    review: tasks.filter((t) => t.status === "review"),
    done: tasks.filter((t) => t.status === "done"),
  };

  return {
    tasks,
    tasksByStatus,
    isLoading,
    refetch,
    createTask: createTaskMutation.mutate,
    createTaskAsync: createTaskMutation.mutateAsync,
    isCreating: createTaskMutation.isPending,
    updateTask: updateTaskMutation.mutate,
    updateTaskAsync: updateTaskMutation.mutateAsync,
    isUpdating: updateTaskMutation.isPending,
    deleteTask: deleteTaskMutation.mutate,
    isDeleting: deleteTaskMutation.isPending,
    updateStatus: updateStatusMutation.mutate,
  };
}
