package com.peachfive.peachtalk.photocard.service;

import com.peachfive.peachtalk.common.storage.ImageAccessPolicy;
import com.peachfive.peachtalk.photocard.repository.PhotocardAlbumRepository;
import org.springframework.stereotype.Component;

// 포토카드 이미지(photocards/...)는 그 카드를 얻은 회원만 볼 수 있다 (S15P31C109-380)
// 아직 얻지 못한 카드, 없는 카드는 모두 거부한다 (조회 API가 404로 답한다. 카드가 있는지조차 알려 주지 않는다)
// 탈퇴·이용 제한 확인은 조회 API가 MemberAccessChecker로 먼저 한다
@Component
public class PhotocardImageAccessPolicy implements ImageAccessPolicy {

    // 포토카드 이미지 키의 앞부분. 예) photocards/3/7f3a9c2e.png
    private static final String KEY_PREFIX = "photocards/";

    private final PhotocardAlbumRepository photocardAlbumRepository;

    public PhotocardImageAccessPolicy(PhotocardAlbumRepository photocardAlbumRepository) {
        this.photocardAlbumRepository = photocardAlbumRepository;
    }

    @Override
    public boolean supports(String key) {
        return key.startsWith(KEY_PREFIX);
    }

    @Override
    public boolean canRead(Long memberId, String key) {
        return photocardAlbumRepository.ownsImage(memberId, key);
    }
}
