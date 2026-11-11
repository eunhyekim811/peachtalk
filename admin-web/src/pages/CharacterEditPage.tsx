import { Alert, App, Button, Descriptions, Form, Space, Spin, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getCharacter, updateCharacter } from '../api/characters'
import type { CharacterDetail, CharacterUpdate } from '../api/characters'
import { ApiError } from '../api/client'
import { formatDateTime } from '../format'
import { CharacterFields } from './CharacterFields'

// 폼이 다루는 값. 서버의 null(없음)은 폼에서 빈 문자열로 다루고, 저장할 때 빈 문자열을 보내면 서버가 지운다
type CharacterForm = Required<CharacterUpdate>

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

      <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 5 }} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="ID">{character.id}</Descriptions.Item>
        <Descriptions.Item label="코드">{character.code}</Descriptions.Item>
        <Descriptions.Item label="그룹">{character.groupName}</Descriptions.Item>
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
        <CharacterFields mode="edit" />

        <Button type="primary" htmlType="submit" loading={saving}>
          저장
        </Button>
      </Form>
    </>
  )
}
