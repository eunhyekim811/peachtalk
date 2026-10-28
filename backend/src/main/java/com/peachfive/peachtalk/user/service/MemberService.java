package com.peachfive.peachtalk.user.service;

import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.common.storage.ImageFile;
import com.peachfive.peachtalk.subscription.service.SubscriptionService;
import com.peachfive.peachtalk.user.dto.MemberResponse;
import com.peachfive.peachtalk.user.dto.UpdateMemberRequest;
import com.peachfive.peachtalk.user.entity.Member;
import com.peachfive.peachtalk.user.entity.MemberImageType;
import com.peachfive.peachtalk.user.entity.MemberStatus;
import com.peachfive.peachtalk.user.repository.MemberRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

// 내 정보 조회·수정 (마이페이지)
@Service
public class MemberService {

    private final MemberRepository memberRepository;
    private final SubscriptionService subscriptionService;
    private final MemberImageService memberImageService;

    public MemberService(MemberRepository memberRepository, SubscriptionService subscriptionService,
                         MemberImageService memberImageService) {
        this.memberRepository = memberRepository;
        this.subscriptionService = subscriptionService;
        this.memberImageService = memberImageService;
    }

    // AUTH-5 내 정보 조회
    @Transactional(readOnly = true)
    public MemberResponse getMe(Long memberId) {
        Member member = findUsableMember(memberId);
        return memberImageService.toMemberResponse(member, subscriptionService.getCurrentPlanCode(member.getId()));
    }

    // AUTH-6 내 정보 수정. 보낸 값만 바꾼다
    // - request 파트·이미지 파트가 모두 없거나 값이 null이면 아무것도 바꾸지 않고 현재 정보를 돌려준다
    // - 생일은 수정할 수 없다 (요청 DTO에 필드가 없어 보내도 무시된다)
    // - 이미지: 파일을 보내면 교체, remove…Image=true면 삭제, 둘을 함께 보내면 400
    // 순서: 회원 확인 → 파일 검사 → 닉네임 중복 확인 → 업로드 → DB 저장
    //       (검사·중복 확인에서 거부되는 요청은 파일을 올리지 않는다)
    @Transactional
    public MemberResponse updateMe(Long memberId, UpdateMemberRequest request,
                                   MultipartFile profileImage, MultipartFile backgroundImage) {
        Member member = findUsableMember(memberId);

        ImageFile newProfile = memberImageService.validate(profileImage);
        ImageFile newBackground = memberImageService.validate(backgroundImage);
        boolean removeProfile = request != null && Boolean.TRUE.equals(request.removeProfileImage());
        boolean removeBackground = request != null && Boolean.TRUE.equals(request.removeBackgroundImage());
        memberImageService.checkNotConflicting(newProfile, removeProfile, MemberImageType.PROFILE);
        memberImageService.checkNotConflicting(newBackground, removeBackground, MemberImageType.BACKGROUND);

        if (request != null) {
            if (request.nickname() != null && !request.nickname().equals(member.getNickname())) {
                changeNickname(member, request.nickname());
            }
            if (request.statusMessage() != null) {
                member.changeStatusMessage(request.statusMessage());
            }
        }
        memberImageService.apply(member, MemberImageType.PROFILE, newProfile, removeProfile);
        memberImageService.apply(member, MemberImageType.BACKGROUND, newBackground, removeBackground);
        saveMember(member);

        return memberImageService.toMemberResponse(member, subscriptionService.getCurrentPlanCode(member.getId()));
    }

    // 자기 닉네임을 그대로 보낸 경우는 위에서 걸러지므로, 여기서는 다른 회원과의 중복만 본다 (탈퇴 회원은 제외)
    private void changeNickname(Member member, String nickname) {
        // 길이(2~12자)는 DTO가 검사한다. 공백만 있는 닉네임은 길이 검사를 통과하므로 따로 막는다
        if (nickname.isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, "닉네임은 2~12자로 입력해 주세요.");
        }
        if (memberRepository.existsByNicknameAndStatusNot(nickname, MemberStatus.WITHDRAWN)) {
            throw new BusinessException(ErrorCode.NICKNAME_ALREADY_EXISTS);
        }
        member.changeNickname(nickname);
    }

    // 미리 검사했어도 동시에 같은 닉네임으로 바꾸면 DB 인덱스에서 막힌다. 그때도 500이 아니라 409로 응답한다
    private void saveMember(Member member) {
        try {
            memberRepository.saveAndFlush(member);
        } catch (DataIntegrityViolationException e) {
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains(Member.NICKNAME_UNIQUE_INDEX)) {
                throw new BusinessException(ErrorCode.NICKNAME_ALREADY_EXISTS);
            }
            throw e;
        }
    }

    // 토큰은 유효해도 그 사이 탈퇴·이용 제한됐을 수 있다 (Access Token은 만료까지 최대 30분 유효)
    // - 없음·탈퇴: 401 UNAUTHORIZED → 앱이 로그인 화면으로 보낸다
    // - 이용 제한: 403 MEMBER_SUSPENDED
    // JWT 필터가 아니라 여기서 막는 이유: 필터에서 막으면 이용 제한 회원이 로그아웃도 못 한다
    private Member findUsableMember(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .filter(found -> found.getStatus() != MemberStatus.WITHDRAWN)
                .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
        if (member.isSuspended()) {
            throw new BusinessException(ErrorCode.MEMBER_SUSPENDED);
        }
        return member;
    }
}
