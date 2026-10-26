package com.peachfive.peachtalk.common.exception;

import com.peachfive.peachtalk.common.response.ErrorResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;


// toResponse -> 직접 만든 private 메서드

// @RestControllerAdvice: 모든 @RestController에서 빠져나온 예외를 이 클래스 한 곳에서 받겠다는 표시.
// 안에 있는 @ExceptionHandler(예외 타입) 메서드 중 타입이 맞는 것이 호출되고,
// 그 메서드가 돌려주는 값이 그대로 앱 응답(JSON)이 된다.
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // 우리 기능 코드가 던진 예외. 상태는 ErrorCode에서, 메시지는 예외에 담긴 것을 쓴다.
    // 메시지 없이 던졌으면 ErrorCode의 기본 메시지가 담겨 있다.
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ErrorResponse> handleBusiness(BusinessException e) {
        return toResponse(e.getErrorCode(), e.getMessage());
    }

    // 요청 본문 JSON이 깨졌거나 타입이 안 맞을 때 (Spring이 던짐)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException e) {
        return toResponse(ErrorCode.INVALID_REQUEST);
    }

    // @Valid를 붙인 요청 DTO의 검증이 실패했을 때 (Spring이 던짐)
    // DTO 어노테이션에 적은 message 중 첫 번째를 그대로 앱에 보낸다
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(FieldError::getDefaultMessage)
                .orElse(ErrorCode.VALIDATION_FAILED.getMessage());
        return toResponse(ErrorCode.VALIDATION_FAILED, message);
    }

    // 없는 주소를 호출했을 때 (Spring이 던짐)
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResource(NoResourceFoundException e) {
        return toResponse(ErrorCode.NOT_FOUND);
    }

    // 위에서 못 잡은 나머지 전부. 원인은 로그에만 남기고 앱에는 내부 오류로만 알린다.
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpected(Exception e) {
        log.error("처리되지 않은 예외", e);
        return toResponse(ErrorCode.INTERNAL_ERROR);
    }

    private ResponseEntity<ErrorResponse> toResponse(ErrorCode errorCode) {
        return toResponse(errorCode, errorCode.getMessage());
    }

    private ResponseEntity<ErrorResponse> toResponse(ErrorCode errorCode, String message) {
        return ResponseEntity.status(errorCode.getStatus()).body(ErrorResponse.of(errorCode, message));
        // HTTP 상태코드는 errorCode의 status 필드에서 가져오고, body에는 ErrorResponse를 담는다
    }
}
