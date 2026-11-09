import React, { createContext, useCallback, useContext, useMemo, useReducer, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { SlideDownNotice } from '../components/common/SlideDownNotice';

// 앱 어디서든 쓰는 안내 (기본 alert 대신, S15P31C109-307)
// - alert: 확인 버튼 하나짜리 안내창. 확인을 누를 때까지 떠 있고, 여러 개면 들어온 순서대로 하나씩 보여 준다
// - toast: 위에서 내려왔다 3초 뒤 사라지는 짧은 안내. 새 안내가 오면 바로 바꿔 보여 준다
// 앱 맨 위(App.tsx)에 두므로 안내 직후 화면을 이동해도 사라지지 않는다

export interface NoticeAlertOptions {
  title?: string;
  confirmText?: string;
}

export interface NoticeApi {
  // 확인(또는 Android 뒤로가기)으로 닫히면 끝나는 Promise. 닫힌 뒤에 할 일이 있으면 await 한다
  alert: (message: string, options?: NoticeAlertOptions) => Promise<void>;
  toast: (message: string) => void;
}

interface NoticeDialog extends NoticeAlertOptions {
  id: number;
  message: string;
}

export interface NoticeState {
  dialogs: NoticeDialog[];
  toast: { id: number; message: string } | null;
}

type NoticeAction =
  | { type: 'alert'; dialog: NoticeDialog }
  | { type: 'close'; id: number }
  | { type: 'toast'; id: number; message: string }
  | { type: 'toastHidden'; id: number };

export const initialNoticeState: NoticeState = { dialogs: [], toast: null };

export function noticeReducer(state: NoticeState, action: NoticeAction): NoticeState {
  switch (action.type) {
    case 'alert':
      return { ...state, dialogs: [...state.dialogs, action.dialog] };
    case 'close':
      return { ...state, dialogs: state.dialogs.filter((dialog) => dialog.id !== action.id) };
    case 'toast':
      return { ...state, toast: { id: action.id, message: action.message } };
    case 'toastHidden':
      // 사라진 안내가 지금 안내일 때만 지운다 (그 사이 새 안내가 왔으면 유지)
      return state.toast?.id === action.id ? { ...state, toast: null } : state;
    default:
      return state;
  }
}

const NoticeContext = createContext<NoticeApi | null>(null);

export const NoticeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const [state, dispatch] = useReducer(noticeReducer, initialNoticeState);
  const nextId = useRef(0);
  const resolvers = useRef(new Map<number, () => void>());

  const alert = useCallback((message: string, options?: NoticeAlertOptions) => {
    if (!message) return Promise.resolve();
    const id = ++nextId.current;
    return new Promise<void>((resolve) => {
      resolvers.current.set(id, resolve);
      dispatch({ type: 'alert', dialog: { id, message, ...options } });
    });
  }, []);

  const toast = useCallback((message: string) => {
    if (!message) return;
    dispatch({ type: 'toast', id: ++nextId.current, message });
  }, []);

  const value = useMemo(() => ({ alert, toast }), [alert, toast]);

  const current = state.dialogs[0];
  const closeCurrent = () => {
    if (!current) return;
    dispatch({ type: 'close', id: current.id });
    resolvers.current.get(current.id)?.();
    resolvers.current.delete(current.id);
  };
  const currentToast = state.toast;

  return (
    <NoticeContext.Provider value={value}>
      {children}
      <ConfirmDialog
        visible={!!current}
        title={current?.title}
        message={current?.message ?? ''}
        confirmText={current?.confirmText}
        cancelText={null}
        onConfirm={closeCurrent}
        onCancel={closeCurrent}
      />
      {currentToast && (
        <View pointerEvents="none" style={[styles.toastLayer, { top: insets.top }]}>
          {/* key를 바꿔 새 안내마다 처음부터 다시 내려오게 한다 */}
          <SlideDownNotice
            key={currentToast.id}
            visible
            message={currentToast.message}
            onHidden={() => dispatch({ type: 'toastHidden', id: currentToast.id })}
          />
        </View>
      )}
    </NoticeContext.Provider>
  );
};

export function useNotice(): NoticeApi {
  const notice = useContext(NoticeContext);
  if (!notice) throw new Error('useNotice는 NoticeProvider 안에서만 쓸 수 있습니다.');
  return notice;
}

const styles = StyleSheet.create({
  // 화면 위에 겹쳐 그리는 층. 터치는 아래 화면으로 그대로 보낸다
  toastLayer: { position: 'absolute', left: 0, right: 0, height: 160, zIndex: 100, elevation: 8 },
});
