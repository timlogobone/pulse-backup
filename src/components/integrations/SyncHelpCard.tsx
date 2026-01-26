import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Info, 
  RefreshCw, 
  Clock, 
  History, 
  Settings2, 
  Zap,
  Calendar,
  ListOrdered
} from "lucide-react";

export function SyncHelpCard() {
  return (
    <Card className="border-border/50 bg-card/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Info className="h-4 w-4 text-primary" />
          Como funcionam as sincronizações?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Sync Automático */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Clock className="h-4 w-4 text-blue-500" />
              <span>Sincronização Automática</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              O sistema atualiza automaticamente os dados das suas integrações conforme a frequência configurada (15, 30 ou 60 minutos). 
              Configure em <strong>"Configurar"</strong> de cada integração.
            </p>
          </div>

          {/* Sync Manual */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <RefreshCw className="h-4 w-4 text-green-500" />
              <span>Sincronização Manual</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Clique no botão <strong>↻</strong> para sincronizar imediatamente os últimos dias (período configurável de 1 a 7 dias).
              Ideal para ver dados atualizados em tempo real.
            </p>
          </div>

          {/* Histórico */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <History className="h-4 w-4 text-purple-500" />
              <span>Importação de Histórico</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Configure a data "Sincronizar desde" para importar até <strong>13 meses</strong> de histórico. 
              Períodos longos são <strong>automaticamente divididos</strong> em blocos de 14 dias 
              e processados em segundo plano — você não precisa fazer nada, basta salvar!
            </p>
          </div>

          {/* Fila */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ListOrdered className="h-4 w-4 text-orange-500" />
              <span>Fila de Sincronização</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Períodos extensos são adicionados à fila e processados automaticamente a cada 5 minutos.
              Acompanhe o progresso na aba <strong>"Fila de Sync"</strong>.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-border/50">
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Settings2 className="h-3.5 w-3.5" />
              <span><strong>Configurar:</strong> Altere período, frequência e opções de cada integração</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              <span><strong>Período Incremental:</strong> Quantos dias são atualizados a cada sync automático</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              <span><strong>Dica:</strong> Desabilite a sincronização automática se preferir controle total manual</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
