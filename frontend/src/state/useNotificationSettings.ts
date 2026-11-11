import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { notificationSettingsService, type NotificationSettings } from '../services/notificationSettingsService';
import { showNotice } from './noticeStore';

export function useNotificationSettings() {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const active = useRef(false);
  const saveInProgress = useRef(false);

  useFocusEffect(useCallback(() => {
    let current = true;
    active.current = true;
    setLoading(true);
    setSaving(saveInProgress.current);
    setError(null);
    notificationSettingsService.getSettings()
      .then(value => { if (current) setSettings(value); })
      .catch(failure => { if (current) setError(failure instanceof Error ? failure.message : '알림 설정을 불러오지 못했습니다.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; active.current = false; };
  }, [reload]));

  const updateSettings = async (patch: Partial<NotificationSettings>) => {
    if (!active.current || loading || error || !settings || saveInProgress.current) return;
    saveInProgress.current = true;
    setSaving(true);
    try {
      const updated = await notificationSettingsService.updateSettings(patch);
      if (active.current) setSettings(updated);
    } catch (failure) {
      if (active.current) showNotice(failure instanceof Error ? failure.message : '알림 설정을 저장하지 못했습니다.', { kind: 'error' });
    } finally {
      saveInProgress.current = false;
      if (active.current) setSaving(false);
    }
  };

  return { settings, loading, error, ready: !!settings && !loading && !saving && !error,
    updateSettings, retry: () => setReload(value => value + 1) };
}
