package com.peachfive.peachtalk.common.response;

import com.peachfive.peachtalk.common.exception.ErrorCode;

public record ErrorResponse(String code, String message) {

    public static ErrorResponse of(ErrorCode errorCode) {
        return new ErrorResponse(errorCode.name(), errorCode.getMessage());
        // errorCode.name(): enum 상수 이름
    }
}
