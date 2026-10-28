package com.peachfive.peachtalk.common.storage;

import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

// 실제 S3 저장소. peachtalk.storage.type=s3일 때 S3StorageConfig가 등록한다
// 앱에는 base-url(CloudFront 주소) + 키로 내보낸다. 버킷 공개·CloudFront 연결은 인프라 범위다 (S15P31C109-138)
public class S3ImageStorage implements ImageStorage {

    private static final Logger log = LoggerFactory.getLogger(S3ImageStorage.class);

    // 키가 바뀔 때마다 새로 만들어지므로(MemberImageType) 같은 키의 내용은 바뀌지 않는다 → 오래 캐시해도 된다
    private static final String CACHE_CONTROL = "public, max-age=31536000, immutable";

    private final S3Client s3Client;
    private final String bucket;
    private final String baseUrl;

    public S3ImageStorage(S3Client s3Client, String bucket, String baseUrl) {
        this.s3Client = s3Client;
        this.bucket = bucket;
        this.baseUrl = baseUrl;
    }

    // S3에 닿지 않거나 거부되면 503. 가입·수정은 롤백되고 앱은 잠시 후 다시 시도한다
    @Override
    public void upload(String key, ImageFile image) {
        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(image.contentType())
                .contentLength(image.size())
                .cacheControl(CACHE_CONTROL)
                .build();
        try {
            s3Client.putObject(request, RequestBody.fromBytes(image.content()));
        } catch (SdkException e) {
            log.warn("S3 업로드 실패 (bucket={}, key={}): {}", bucket, key, e.toString());
            throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        }
    }

    // S3는 없는 키를 지워도 성공으로 응답한다. 실패하면 예외를 그대로 던지고, 호출하는 쪽이 로그만 남긴다
    @Override
    public void delete(String key) {
        s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
    }

    @Override
    public String toUrl(String key) {
        return StorageUrls.join(baseUrl, key);
    }
}
