import { ReportMessagePayload, ReportResult } from '../types/report';
import { API_CONFIG } from './apiConfig';

export interface ReportService {
  reportMessage(payload: ReportMessagePayload): Promise<ReportResult>;
}

class MockReportService implements ReportService {
  private reportedMessageIds = new Set<string>();
  public forceFailure = false;

  async reportMessage(payload: ReportMessagePayload): Promise<ReportResult> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/reports/message`, {
      //   method: 'POST',
      //   headers: getHeaders(),
      //   body: JSON.stringify(payload),
      // });
      // return await res.json();
    }

    await new Promise((res) => setTimeout(res, 500));

    if (this.forceFailure) {
      throw new Error('서버 처리 중 오류가 발생했습니다. (Dev Scenario: 신고 실패)');
    }

    if (this.reportedMessageIds.has(payload.messageId)) {
      return {
        success: false,
        isDuplicate: true,
        message: '이미 검토가 접수된 메시지입니다.',
      };
    }

    this.reportedMessageIds.add(payload.messageId);

    return {
      success: true,
      reportId: `rep-${Date.now()}`,
      message: '신고가 정상적으로 접수되었습니다. 운영팀과 AI 가드레일 모듈에서 검토합니다.',
    };
  }

  resetReports() {
    this.reportedMessageIds.clear();
  }
}

export const reportService = new MockReportService();
