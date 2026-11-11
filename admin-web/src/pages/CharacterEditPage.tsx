import { Alert, App, Button, Card, Col, Descriptions, Form, Input, InputNumber, Row, Space, Spin, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getCharacter, updateCharacter } from '../api/characters'
import type { CharacterDetail, CharacterUpdate } from '../api/characters'
import { ApiError } from '../api/client'
import { formatDateTime } from '../format'

// 폼이 다루는 값. 서버의 null(없음)은 폼에서 빈 문자열로 다루고, 저장할 때 빈 문자열을 보내면 서버가 지운다
type CharacterForm = Required<CharacterUpdate>

const COLOR_RULE = { pattern: /^#[0-9A-Fa-f]{6}$/, message: '#RRGGBB 형식으로 입력해 주세요. (예: #FF8FA3)' }
const required = (label: string) => ({ required: true, whitespace: true, message: `${label}을(를) 입력해 주세요.` })

function toForm(character: CharacterDetail): CharacterForm {
  return {
    name: character.name,
    nameEn: character.nameEn,
    shortBio: character.shortBio,
    bio: character.bio,
    initialMessage: character.initialMessage,
    channelPreviewText: character.channelPreviewText ?? '',
    themeColor: character.themeColor,
    avatarBgColor: character.avatarBgColor,
    personaProfile: character.personaProfile,
    voiceId: character.voiceId ?? '',
    proactiveMinHours: character.proactiveMinHours,
    proactiveMaxHours: character.proactiveMaxHours,
  }
}

// 캐릭터를 불러온 뒤에 수정 폼을 그린다
// 폼을 따로 뗀 이유: 폼(Form.useForm)은 화면에 그려질 때 만들어야 처음 값(initialValues)이 제대로 들어간다
export function CharacterEditPage() {
  const characterId = Number(useParams().characterId)
  const [character, setCharacter] = useState<CharacterDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    getCharacter(characterId)
      .then(setCharacter)
      .catch((e: unknown) => setLoadError(e instanceof ApiError ? e.message : '캐릭터를 불러오지 못했습니다.'))
  }, [characterId])

  if (loadError) {
    return <Alert type="error" showIcon title={loadError} action={<Link to="/characters">목록으로</Link>} />
  }
  if (!character) {
    return <Spin />
  }
  return <CharacterEditForm key={character.id} loaded={character} />
}

function CharacterEditForm({ loaded }: { loaded: CharacterDetail }) {
  const { message } = App.useApp()
  const [form] = Form.useForm<CharacterForm>()
  const [character, setCharacter] = useState(loaded)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async (values: CharacterForm) => {
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await updateCharacter(character.id, values)
      setCharacter(saved)
      form.setFieldsValue(toForm(saved))
      message.success('저장했습니다.')
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Space align="baseline" style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {character.name} 수정
        </Typography.Title>
        <Link to="/characters">목록으로</Link>
      </Space>

      <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 4 }} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="ID">{character.id}</Descriptions.Item>
        <Descriptions.Item label="코드">{character.code}</Descriptions.Item>
        <Descriptions.Item label="페르소나 버전">{character.personaVersion}</Descriptions.Item>
        <Descriptions.Item label="마지막 수정">{formatDateTime(character.updatedAt)}</Descriptions.Item>
      </Descriptions>

      {saveError && <Alert type="error" showIcon title={saveError} style={{ marginBottom: 16 }} />}

      {/* 처음 값은 initialValues로 넣고, 저장 뒤에는 save()가 서버가 돌려준 값으로 다시 채운다 */}
      <Form<CharacterForm>
        form={form}
        layout="vertical"
        initialValues={toForm(loaded)}
        onFinish={save}
        requiredMark={false}
      >
        <Card title="프로필 (앱에 보이는 정보)" style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="이름" name="name" rules={[required('이름'), { max: 100 }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="영문 이름" name="nameEn" rules={[required('영문 이름'), { max: 100 }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="한 줄 소개" name="shortBio" rules={[required('한 줄 소개'), { max: 200 }]}>
            <Input showCount maxLength={200} />
          </Form.Item>
          <Form.Item label="상세 소개" name="bio" rules={[required('상세 소개')]}>
            <Input.TextArea autoSize={{ minRows: 3, maxRows: 10 }} />
          </Form.Item>
          <Form.Item
            label="첫 인사"
            name="initialMessage"
            rules={[required('첫 인사')]}
            extra="새로 만들어지는 대화방부터 적용됩니다. 이미 있는 대화방의 첫 인사는 바뀌지 않습니다."
          >
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} />
          </Form.Item>
          <Form.Item
            label="프로필 말풍선 문구"
            name="channelPreviewText"
            rules={[{ max: 100 }]}
            extra="비우면 앱 기본 문구가 보입니다. 줄바꿈도 그대로 저장됩니다."
          >
            {/* 저장된 문구에 줄바꿈이 있다. 한 줄 입력칸(Input)은 줄바꿈을 지워 버리므로 여러 줄 입력칸을 쓴다 */}
            <Input.TextArea showCount maxLength={100} autoSize={{ minRows: 2, maxRows: 4 }} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="대표 색" name="themeColor" rules={[required('대표 색'), COLOR_RULE]}>
                <Input placeholder="#FF8FA3" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="아바타 배경 색" name="avatarBgColor" rules={[required('아바타 배경 색'), COLOR_RULE]}>
                <Input placeholder="#FFE5EC" />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card title="페르소나 (AI 대화에 쓰는 설정, 앱에는 보이지 않음)" style={{ marginBottom: 16 }}>
          <Form.Item
            label="페르소나"
            name="personaProfile"
            rules={[required('페르소나')]}
            extra="내용을 바꿔 저장하면 페르소나 버전이 1 오르고, 다음 대화부터 적용됩니다."
          >
            <Input.TextArea autoSize={{ minRows: 10, maxRows: 30 }} />
          </Form.Item>
        </Card>

        <Card title="음성·선제발화" style={{ marginBottom: 16 }}>
          <Form.Item
            label="음성 ID"
            name="voiceId"
            rules={[{ max: 50 }]}
            extra="AI 서버에 등록된 목소리 이름입니다. 비우면 이 캐릭터는 음성 듣기를 지원하지 않습니다."
          >
            <Input style={{ maxWidth: 320 }} />
          </Form.Item>
          <Space align="start" size="large">
            <Form.Item
              label="선제발화 최소 간격(시간)"
              name="proactiveMinHours"
              rules={[{ required: true, message: '최소 간격을 입력해 주세요.' }]}
            >
              <InputNumber min={1} precision={0} />
            </Form.Item>
            <Form.Item
              label="선제발화 최대 간격(시간)"
              name="proactiveMaxHours"
              dependencies={['proactiveMinHours']}
              rules={[
                { required: true, message: '최대 간격을 입력해 주세요.' },
                ({ getFieldValue }) => ({
                  validator: (_, max: number | null) =>
                    max == null || max >= getFieldValue('proactiveMinHours')
                      ? Promise.resolve()
                      : Promise.reject(new Error('최대 간격은 최소 간격보다 작을 수 없습니다.')),
                }),
              ]}
            >
              <InputNumber min={1} precision={0} />
            </Form.Item>
          </Space>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            마지막 대화 뒤 이 범위 안의 시간이 지나면 캐릭터가 먼저 말을 겁니다. 다음 예약부터 적용됩니다.
          </Typography.Paragraph>
        </Card>

        <Button type="primary" htmlType="submit" loading={saving}>
          저장
        </Button>
      </Form>
    </>
  )
}
