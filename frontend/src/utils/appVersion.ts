import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import appConfig from '../../app.json';

export function getAppVersion(): string {
  if (isRunningInExpoGo()) return `${appConfig.expo.version} (개발)`;
  const application = requireOptionalNativeModule<{
    nativeApplicationVersion?: string;
    nativeBuildVersion?: string;
  }>('ExpoApplication');
  if (!application?.nativeApplicationVersion) return `${appConfig.expo.version} (설정 기준)`;
  return application.nativeBuildVersion
    ? `${application.nativeApplicationVersion} (${application.nativeBuildVersion})`
    : application.nativeApplicationVersion;
}
