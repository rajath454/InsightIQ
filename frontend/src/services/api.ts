import axios from 'axios';
import type { 
  DatasetMeta, 
  DatasetProfile, 
  QualityReport, 
  AuditEntry, 
  CopilotMessage, 
  RFMReport, 
  AnomalyReport 
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api/v1' : '/api/v1');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

export const api = {
  // Datasets
  async getDatasets(): Promise<DatasetMeta[]> {
    const response = await apiClient.get<DatasetMeta[]>('/datasets');
    return response.data;
  },

  async getDatasetProfile(datasetId: string): Promise<DatasetProfile> {
    const response = await apiClient.get<DatasetProfile>(`/datasets/${datasetId}/profile`);
    return response.data;
  },

  async getDatasetQuality(datasetId: string): Promise<QualityReport> {
    const response = await apiClient.get<QualityReport>(`/datasets/${datasetId}/quality`);
    return response.data;
  },

  async getAuditHistory(datasetId: string): Promise<AuditEntry[]> {
    const response = await apiClient.get<AuditEntry[]>(`/datasets/${datasetId}/audit-history`);
    return response.data;
  },

  // Cleaning
  async cleanDataset(
    datasetId: string, 
    actionType: string, 
    column?: string, 
    method: string = 'auto'
  ): Promise<{
    audit_entry: AuditEntry;
    audit_history: AuditEntry[];
    profile: DatasetProfile;
    quality: QualityReport;
  }> {
    const response = await apiClient.post(`/datasets/${datasetId}/clean`, {
      action_type: actionType,
      column,
      method,
    });
    return response.data;
  },

  async revertDataset(datasetId: string): Promise<{ quality: QualityReport }> {
    const response = await apiClient.post(`/datasets/${datasetId}/revert`);
    return response.data;
  },

  // SQL & Copilot
  async executeSQL(datasetId: string, query: string): Promise<any> {
    const response = await apiClient.post('/sql/query', {
      dataset_id: datasetId,
      query,
    });
    return response.data;
  },

  async askCopilot(datasetId: string, question: string, sqlOverride?: string): Promise<CopilotMessage> {
    const response = await apiClient.post('/copilot/chat', {
      dataset_id: datasetId,
      question,
      sql_override: sqlOverride,
    });
    return {
      id: `copilot_${Date.now()}`,
      sender: 'copilot',
      timestamp: new Date().toLocaleTimeString(),
      ...response.data,
    };
  },

  // Advanced Analytics
  async getRFM(datasetId: string): Promise<RFMReport> {
    const response = await apiClient.get<RFMReport>(`/analytics/${datasetId}/rfm`);
    return response.data;
  },

  async getAnomalies(datasetId: string): Promise<AnomalyReport> {
    const response = await apiClient.get<AnomalyReport>(`/analytics/${datasetId}/anomalies`);
    return response.data;
  },

  // Upload
  async uploadDataset(file: File): Promise<{
    dataset_id: string;
    profile: DatasetProfile;
    quality: QualityReport;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/datasets/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
};
