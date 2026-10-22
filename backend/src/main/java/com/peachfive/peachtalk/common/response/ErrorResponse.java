package com.peachfive.peachtalk.common.response;

import com.peachfive.peachtalk.common.exception.ErrorCode;

/**
 * 오류 응답 본문. 앱·FastAPI와 합의한 형식이며 필드는 이 둘뿐이다.
 *
 * {"code": "NOT_FOUND", "message": "요청한 대상을 찾을 수 없습니다."}
 */
public record ErrorResponse(String code, String message) {

    public static ErrorResponse of(ErrorCode errorCode) {
        return new ErrorResponse(errorCode.name(), errorCode.getMessage());
    }
}
