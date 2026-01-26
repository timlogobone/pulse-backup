import React, { useCallback, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FileSpreadsheet, ArrowLeft, Info } from "lucide-react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CsvUploader } from "@/components/import/CsvUploader";
import { ImportPreview } from "@/components/import/ImportPreview";
import { useImportKpi } from "@/hooks/useImportKpi";
import { useToast } from "@/hooks/use-toast";

export default function ImportDataPage() {
  const { orgId, accountId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { 
    parsing, 
    parseResult, 
    parseCSV, 
    importMutation, 
    reset, 
    generateTemplate 
  } = useImportKpi(accountId || "");

  const handleFileSelect = useCallback(async (file: File) => {
    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Arquivo muito grande",
        description: "O arquivo deve ter no máximo 5MB.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    try {
      await parseCSV(file);
    } catch (error) {
      toast({
        title: "Erro ao processar arquivo",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
      setSelectedFile(null);
    }
  }, [parseCSV, toast]);

  const handleClear = useCallback(() => {
    setSelectedFile(null);
    reset();
  }, [reset]);

  const handleImport = useCallback(() => {
    if (parseResult?.rows) {
      importMutation.mutate(parseResult.rows);
    }
  }, [parseResult, importMutation]);

  const handleImportSuccess = useCallback(() => {
    setSelectedFile(null);
    // Navigate back to overview after successful import
    navigate(`/app/org/${orgId}/account/${accountId}/overview`);
  }, [navigate, orgId, accountId]);

  // Watch for import success
  React.useEffect(() => {
    if (importMutation.isSuccess) {
      handleImportSuccess();
    }
  }, [importMutation.isSuccess, handleImportSuccess]);

  return (
    <AppLayout>
      <div className="container max-w-4xl py-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/app/org/${orgId}/account/${accountId}/integrations`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <PageHeader
            title="Importar Dados"
            description="Importe dados históricos de faturamento via arquivo CSV"
          />
        </div>

        {/* Info Card */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Use esta ferramenta para importar dados históricos que não podem ser sincronizados 
            automaticamente (ex: dados anteriores à migração para a plataforma de e-commerce atual).
            Os dados importados serão mesclados com os existentes.
          </AlertDescription>
        </Alert>

        {/* Main Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Dados de Faturamento</CardTitle>
                <CardDescription>
                  Pedidos e receita (captados e faturados) por dia
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Template Info */}
            <div className="p-4 rounded-lg bg-muted/50 space-y-3">
              <p className="text-sm font-medium">Formato esperado do CSV:</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">date</span>
                  <span className="text-xs text-muted-foreground block">YYYY-MM-DD ou DD/MM/YYYY</span>
                </div>
                <div>
                  <span className="text-muted-foreground">orders_captured</span>
                  <span className="text-xs text-muted-foreground block">Pedidos captados</span>
                </div>
                <div>
                  <span className="text-muted-foreground">orders_paid</span>
                  <span className="text-xs text-muted-foreground block">Pedidos faturados</span>
                </div>
                <div>
                  <span className="text-muted-foreground">revenue_products_captured</span>
                  <span className="text-xs text-muted-foreground block">Receita captada</span>
                </div>
                <div>
                  <span className="text-muted-foreground">revenue_products</span>
                  <span className="text-xs text-muted-foreground block">Receita faturada</span>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={generateTemplate}>
                Baixar Template CSV
              </Button>
            </div>

            {/* Uploader or Preview */}
            {!parseResult ? (
              <CsvUploader
                onFileSelect={handleFileSelect}
                isLoading={parsing}
                selectedFile={selectedFile}
                onClear={handleClear}
              />
            ) : (
              <ImportPreview
                result={parseResult}
                onImport={handleImport}
                onCancel={handleClear}
                onDownloadTemplate={generateTemplate}
                isImporting={importMutation.isPending}
              />
            )}

            {parsing && (
              <div className="text-center py-4 text-muted-foreground">
                Processando arquivo...
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
