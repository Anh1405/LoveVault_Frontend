// src/components/home/modals/SettingsModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import { registerWebPushForCurrentDevice } from '../../../services/webPushService';
import { decodeQrImageOnWeb, buildDynamicMomoQrUrl } from '../../../utils/momoVietQr';
import {
  View,
  Text,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Share,
  Alert,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../../store/useAuthStore';
import { api } from '../../../services/api';
import { ThemeColors, ThemePreset, ColorMode } from '../../../constants/theme';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { LocalNotificationService } from '../../../services/notification.service';
import { pickImageAsBase64 } from '../../../utils/imageUtils';
import { HEART_SKINS, HEART_ANIM_STYLES } from './modalConstantsAndUtils';
import { styles } from './modalSharedStyles';

const showAlert = (title: string, message?: string) => {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
};

const showConfirm = (
    title: string,
    message: string,
    confirmText: string,
    onConfirm: () => void | Promise<void>,
    destructive = false,
) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Hủy', style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: () => void onConfirm(),
    },
  ]);
};

const extractServerError = (err: any, fallback: string): string => {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg) && msg.length > 0) return String(msg[0]);
  if (typeof msg === 'string' && msg.trim()) return msg.trim();
  return fallback;
};

const copyTextToClipboardWeb = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Bỏ qua để dùng fallback bên dưới
  }
  if (typeof window !== 'undefined') {
    window.prompt('Sao chép chuỗi dữ liệu phòng bên dưới (Ctrl + C):', text);
    return true;
  }
  return false;
};

export const SettingsModal: React.FC<{
  visible: boolean;
  colors: ThemeColors;
  onClose: () => void;
  onOpenFullProfile?: () => void;
  onLogout: () => void;
  onExportBackup: () => Promise<string>;
  onImportBackup: (rawJson: string) => Promise<void>;
}> = ({
        visible,
        colors,
        onClose,
        onOpenFullProfile,
        onLogout,
        onExportBackup,
        onImportBackup,
      }) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenWidth < 360;
  const isLargeScreen = screenWidth >= 640;

  const { user, token, setAuth } = useAuthStore();
  const {
    themePreset,
    colorMode,
    counterStyle,
    countFromOne,
    enableHeroParticles,
    notificationPrefs,
    socialPrefs,
    myProfile,
    partnerProfile,
    momoFund,
    appPinCode,
    updateAppearance,
    updateNotificationPrefs,
    updateSocialPrefs,
    updateProfiles,
    updateMomoFund,
    setPinCode,
  } = useSettingsStore();

  const [showImportBox, setShowImportBox] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [editFullName, setEditFullName] = useState(user?.fullName || myProfile.nickname || '');
  const [editMyNickname, setEditMyNickname] = useState(myProfile.nickname || '');
  const [editPartnerNickname, setEditPartnerNickname] = useState(partnerProfile.nickname || '');
  const [editStatusText, setEditStatusText] = useState(myProfile.customStatusText || '');
  const [savingUserInfo, setSavingUserInfo] = useState(false);
  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [updatingWallpaper, setUpdatingWallpaper] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [momoEnabled, setMomoEnabled] = useState<boolean>(
      (momoFund as any)?.enabled !== false,
  );
  const [momoPhone, setMomoPhone] = useState(momoFund?.holderPhone || '');
  const [momoHolder, setMomoHolder] = useState(momoFund?.holderName || 'Quỹ chung hai đứa');
  const [momoLink, setMomoLink] = useState(momoFund?.momoPaymentLink || '');
  const [savingMomo, setSavingMomo] = useState(false);
  const [qrBankBin, setQrBankBin] = useState(momoFund?.qrBankBin || '971025');
  const [qrAccountName, setQrAccountName] = useState(momoFund?.qrAccountName || '');
  const [decodingQr, setDecodingQr] = useState(false);
  const [activatingPush, setActivatingPush] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Chỉ nạp dữ liệu form đúng lúc mở modal (tránh bị polling nền ghi đè khi đang gõ)
  const wasVisibleRef = useRef(false);
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setQrBankBin(momoFund?.qrBankBin || '971025');
      setQrAccountName(momoFund?.qrAccountName || '');
      setEditFullName(user?.fullName || myProfile.nickname || '');
      setEditMyNickname(myProfile.nickname || '');
      setEditPartnerNickname(partnerProfile.nickname || '');
      setEditStatusText(myProfile.customStatusText || '');
      setMomoEnabled((momoFund as any)?.enabled !== false);
      setMomoPhone(momoFund?.holderPhone || '');
      setMomoHolder(momoFund?.holderName || 'Quỹ chung hai đứa');
      setMomoLink(momoFund?.momoPaymentLink || '');
      setShowPasswordForm(false);
      setCurrentPassword('');
      setNewPassword('');
      setPinInput('');
      setShowImportBox(false);
      setImportJsonText('');
    }
    wasVisibleRef.current = visible;
  }, [visible, user, myProfile, partnerProfile, momoFund]);

  const handleConfirmImport = async () => {
    if (!importJsonText.trim()) {
      showAlert('Chưa có dữ liệu', 'Vui lòng dán nội dung JSON bản sao lưu vào ô.');
      return;
    }
    setImporting(true);
    try {
      await onImportBackup(importJsonText.trim());
      setImportJsonText('');
      setShowImportBox(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert(
          'Đồng bộ thành công',
          'Toàn bộ dữ liệu chung của phòng (hình nền, biệt danh, lịch hẹn, mục tiêu, phiếu hẹn) đã được cập nhật!',
      );
    } catch {
      showAlert(
          'Dữ liệu không hợp lệ',
          'Chuỗi JSON sao lưu bị lỗi định dạng. Vui lòng kiểm tra lại.',
      );
    } finally {
      setImporting(false);
    }
  };

  const handleToggleMomoEnabled = async (val: boolean) => {
    setMomoEnabled(val);
    try {
      await updateMomoFund({
        ...(momoFund as any),
        enabled: val,
      } as any);
      void Haptics.selectionAsync().catch(() => {});
    } catch {
      setMomoEnabled(!val);
      showAlert('Lỗi cập nhật', 'Không thể thay đổi trạng thái Quỹ MoMo. Hãy thử lại.');
    }
  };

  const handlePickMyAvatar = async () => {
    if (pickingAvatar) return;
    setPickingAvatar(true);
    try {
      const base64Uri = await pickImageAsBase64(400);
      if (!base64Uri) return;

      await updateProfiles({ avatarUri: base64Uri });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      showAlert('Không thể đổi ảnh đại diện', 'Vui lòng kiểm tra quyền truy cập ảnh và thử lại.');
    } finally {
      setPickingAvatar(false);
    }
  };

  const handleSaveUserAccountInfo = async () => {
    if (savingUserInfo) return;
    setSavingUserInfo(true);
    try {
      const cleanName = editFullName.trim() || 'Bạn';
      const cleanMyNick = editMyNickname.trim() || cleanName;
      const cleanPartnerNick = editPartnerNickname.trim() || 'Người ấy';
      const cleanStatus = editStatusText.trim() || 'Đang hoạt động';

      await updateProfiles(
          {
            nickname: cleanMyNick,
            customStatusText: cleanStatus,
          },
          {
            nickname: cleanPartnerNick,
          },
      );

      let serverNameSynced = true;
      if (user && token) {
        const updatedUser = { ...user, fullName: cleanName };
        await setAuth(token, updatedUser, user.coupleId);
        try {
          await api.patch('/api/v1/auth/me', { fullName: cleanName });
        } catch {
          serverNameSynced = false;
        }
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert(
          'Đã cập nhật',
          serverNameSynced
              ? 'Biệt danh chung trong phòng và hồ sơ của bạn đã được lưu.'
              : 'Biệt danh chung đã được lưu. Tên tài khoản sẽ đồng bộ khi kết nối ổn định.',
      );
    } catch {
      showAlert('Không thể lưu hồ sơ', 'Có lỗi xảy ra khi cập nhật thông tin. Vui lòng thử lại.');
    } finally {
      setSavingUserInfo(false);
    }
  };

  const handleChangePassword = async () => {
    if (changingPassword) return;
    if (!currentPassword.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 6) {
      showAlert('Thông tin chưa hợp lệ', 'Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }
    if (currentPassword === newPassword) {
      showAlert('Mật khẩu trùng lặp', 'Mật khẩu mới cần khác mật khẩu hiện tại.');
      return;
    }

    setChangingPassword(true);
    try {
      await api.patch('/api/v1/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert('Thành công', 'Mật khẩu tài khoản đã được thay đổi.');
    } catch (err: any) {
      showAlert(
          'Không thể đổi mật khẩu',
          extractServerError(
              err,
              'Mật khẩu hiện tại không đúng hoặc máy chủ không phản hồi. Vui lòng thử lại.',
          ),
      );
    } finally {
      setChangingPassword(false);
    }
  };
  const handlePickMomoQrImage = async () => {
    if (decodingQr) return;
    setDecodingQr(true);
    try {
      const base64Uri = await pickImageAsBase64(800);
      if (!base64Uri) return;

      const parsed = await decodeQrImageOnWeb(base64Uri);
      if (!parsed) {
        showAlert(
            'Chưa đọc được tự động',
            'Trình duyệt chưa giải mã được ảnh QR này. Bạn chỉ cần nhập trực tiếp SĐT MoMo giữ quỹ và Tên chủ quỹ bên dưới — hệ thống vẫn tự tạo mã QR chuyển tiền động cho bạn!',
        );
        return;
      }

      const nextHolderName = parsed.accountName || momoHolder.trim() || 'Quỹ chung hai đứa';
      setMomoPhone(parsed.accountNo);
      setMomoHolder(nextHolderName);
      setQrBankBin(parsed.bankBin);
      setQrAccountName(parsed.accountName);

      await updateMomoFund({
        ...momoFund,
        enabled: true,
        holderPhone: parsed.accountNo,
        holderName: nextHolderName,
        qrBankBin: parsed.bankBin,
        qrAccountName: parsed.accountName,
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert(
          'Đã nhận diện QR MoMo',
          `Tài khoản nhận quỹ: ${parsed.accountNo} (${parsed.accountName || nextHolderName}). Cả hai bạn trong phòng đã có thể quét QR theo từng mức tiền!`,
      );
    } finally {
      setDecodingQr(false);
    }
  };
  const handleSaveMomoConfig = async () => {
    if (savingMomo) return;
    // Cho phép cả SĐT (9-11 số) lẫn mã tài khoản ảo VietQR của MoMo (VD: PSG2624411300000017)
    const cleanedAccount = momoPhone.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const isPhoneNumber = /^[0-9]{9,11}$/.test(cleanedAccount);
    const isVirtualAccount = /^[A-Z0-9]{6,25}$/.test(cleanedAccount);

    if (cleanedAccount && !isPhoneNumber && !isVirtualAccount) {
      showAlert(
          'Thông tin quỹ chưa hợp lệ',
          'Vui lòng nhập SĐT MoMo (9–11 số) hoặc tải ảnh QR MoMo để lấy mã tài khoản nhận quỹ.',
      );
      return;
    }

    let cleanedLink = momoLink.trim();
    if (cleanedLink && !/^(https?:\/\/|momo:\/\/)/i.test(cleanedLink)) {
      cleanedLink = `https://${cleanedLink}`;
    }

    setSavingMomo(true);
    try {
      await updateMomoFund({
        ...momoFund,
        enabled: momoEnabled,
        holderPhone: cleanedAccount,
        holderName: momoHolder.trim() || 'Quỹ chung hai đứa',
        momoPaymentLink: cleanedLink,
        qrBankBin: qrBankBin || '971025',
        qrAccountName: qrAccountName.trim().toUpperCase(),
      });
      setMomoPhone(cleanedAccount);
      setMomoLink(cleanedLink);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showAlert('Đã lưu cấu hình MoMo', 'Thông tin Quỹ chung MoMo của phòng đã được cập nhật.');
    } catch {
      showAlert('Lỗi lưu cấu hình', 'Không thể lưu thông tin Quỹ MoMo. Vui lòng thử lại.');
    } finally {
      setSavingMomo(false);
    }
  };

  const pickWallpaper = async () => {
    if (updatingWallpaper) return;
    setUpdatingWallpaper(true);
    try {
      const base64Uri = await pickImageAsBase64(1080);
      if (!base64Uri) return;

      await updateAppearance({ heroWallpaperUri: base64Uri });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      showAlert('Không thể đổi ảnh nền', 'Vui lòng kiểm tra quyền truy cập thư viện ảnh và thử lại.');
    } finally {
      setUpdatingWallpaper(false);
    }
  };

  const handleRemoveWallpaper = async () => {
    if (updatingWallpaper) return;
    setUpdatingWallpaper(true);
    try {
      await updateAppearance({ heroWallpaperUri: null });
      void Haptics.selectionAsync().catch(() => {});
    } catch {
      showAlert('Lỗi', 'Không thể xóa ảnh nền chung. Vui lòng thử lại.');
    } finally {
      setUpdatingWallpaper(false);
    }
  };

  const handleActivateDevicePush = async () => {
    if (activatingPush) return;
    setActivatingPush(true);
    try {
      if (Platform.OS === 'web') {
        const result = await registerWebPushForCurrentDevice();
        const status = (result as any)?.status;

        if (status === 'ENABLED') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          showAlert(
              'Đã bật thông báo đẩy',
              'Thiết bị này sẽ nhận thông báo ngoài màn hình khóa ngay khi người ấy tương tác!',
          );
        } else if (status === 'IOS_NEEDS_HOME_SCREEN') {
          showAlert(
              'Hướng dẫn cho iPhone (iOS)',
              'Trên iPhone, hãy bấm biểu tượng Chia sẻ (□↑) ở thanh dưới cùng của Safari → chọn "Thêm vào MH chính", sau đó mở app từ icon ngoài màn hình chính rồi bấm lại nút này nhé!',
          );
        } else if (status === 'DENIED') {
          showAlert(
              'Quyền thông báo đang bị chặn',
              'Trình duyệt đang chặn thông báo của trang web này. Hãy mở phần Cài đặt của trình duyệt để cho phép lại nhé.',
          );
        } else {
          showAlert(
              'Chưa kích hoạt được thông báo đẩy',
              'Trình duyệt hiện tại chưa hỗ trợ Web Push hoặc kết nối tới máy chủ thông báo bị gián đoạn.',
          );
        }
      } else {
        const reqFn = (LocalNotificationService as any)?.requestPermissions;
        if (typeof reqFn === 'function') {
          await reqFn();
        }
      }
    } catch {
      showAlert(
          'Lỗi kích hoạt thông báo',
          'Không thể đăng ký thông báo đẩy cho thiết bị này. Vui lòng thử lại sau.',
      );
    } finally {
      setActivatingPush(false);
    }
  };

  const handleToggleMasterNotif = async (enabled: boolean) => {
    await updateNotificationPrefs({ masterEnabled: enabled });
    if (enabled) {
      await handleActivateDevicePush();
    } else {
      await Promise.resolve(LocalNotificationService.clearAllReminders()).catch(() => null);
    }
  };

  const handleSavePin = async () => {
    const cleanPin = pinInput.replace(/[^0-9]/g, '');
    if (cleanPin.length !== 4) {
      showAlert('Mã PIN chưa hợp lệ', 'Vui lòng nhập đủ 4 chữ số để đặt mã PIN.');
      return;
    }
    await setPinCode(cleanPin);
    setPinInput('');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showAlert('Đã lưu mã PIN', 'Khóa bảo mật 4 chữ số đã được kích hoạt trên thiết bị này.');
  };

  const handleDisablePin = () => {
    showConfirm(
        'Tắt mã PIN bảo mật',
        'Ứng dụng trên thiết bị này sẽ không yêu cầu nhập mã PIN khi mở nữa. Bạn muốn tiếp tục?',
        'Tắt khóa',
        async () => {
          await setPinCode(null);
          setPinInput('');
          void Haptics.selectionAsync().catch(() => {});
          showAlert('Đã tắt mã PIN', 'Khóa bảo mật đã được gỡ bỏ.');
        },
        true,
    );
  };

  const handleBackup = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const jsonData = await onExportBackup();
      if (Platform.OS === 'web') {
        const ok = await copyTextToClipboardWeb(jsonData);
        if (ok) {
          showAlert(
              'Đã sao chép dữ liệu phòng',
              'Nội dung JSON bản sao lưu đã được chép vào bộ nhớ tạm. Bạn có thể dán gửi cho người thương để đồng bộ.',
          );
        }
        return;
      }

      await Share.share({
        title: 'Đồng bộ phòng chung LoveVault',
        message: jsonData,
      });
    } catch {
      showAlert('Không thể xuất dữ liệu', 'Có lỗi xảy ra khi tạo bản sao lưu phòng.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = () => {
    if (deletingAccount) return;
    showConfirm(
        'Xóa tài khoản',
        'Toàn bộ dữ liệu kỷ niệm và liên kết cặp đôi sẽ bị xóa vĩnh viễn và không thể khôi phục. Bạn có chắc chắn muốn tiếp tục?',
        'Xóa tài khoản',
        async () => {
          setDeletingAccount(true);
          try {
            await api.delete('/api/v1/auth/me');
            onClose();
            onLogout();
          } catch (err: any) {
            const status = err?.response?.status;
            if (status === 404 || status === 405) {
              showAlert(
                  'Chưa hỗ trợ xóa trực tiếp',
                  'Máy chủ hiện chưa mở API xóa vĩnh viễn tài khoản. Bạn có thể chọn "Đăng xuất" ở bên dưới nếu muốn thoát thiết bị này.',
              );
            } else {
              showAlert(
                  'Không thể xóa tài khoản',
                  extractServerError(err, 'Kết nối máy chủ thất bại. Vui lòng thử lại sau.'),
              );
            }
          } finally {
            setDeletingAccount(false);
          }
        },
        true,
    );
  };

  const handleConfirmLogout = () => {
    showConfirm(
        'Đăng xuất',
        'Bạn muốn đăng xuất khỏi tài khoản trên thiết bị này?',
        'Đăng xuất',
        () => {
          onClose();
          onLogout();
        },
        true,
    );
  };

  const avatarInitial = (myProfile?.nickname || user?.fullName || '?')
      .trim()
      .slice(0, 1)
      .toUpperCase();

  const responsiveSheetStyle = {
    width: '100%' as const,
    maxWidth: isLargeScreen ? 600 : ('100%' as const),
    maxHeight: Math.round(screenHeight * (isLargeScreen ? 0.88 : 0.92)),
    alignSelf: 'center' as const,
    borderBottomLeftRadius: isLargeScreen ? 24 : 0,
    borderBottomRightRadius: isLargeScreen ? 24 : 0,
    marginBottom: isLargeScreen ? 20 : 0,
  };

  return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <KeyboardAvoidingView
            style={[
              styles.backdrop,
              { backgroundColor: colors.backdrop },
              isLargeScreen && { justifyContent: 'center', padding: 16 },
            ]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
              style={[
                styles.sheetCard,
                { backgroundColor: colors.surface },
                responsiveSheetStyle,
              ]}
          >
            <View style={styles.sheetDragHandle} />
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Tùy chỉnh phòng chung & Tài khoản
            </Text>

            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginBottom: 12 }} />

            <ScrollView
                style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : undefined}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.scrollContentContainer}
            >
              {/* MỤC 1: THÔNG TIN USER & BIỆT DANH CHUNG */}
              <View style={[styles.settingsGroupBox, { borderColor: colors.borderSubtle }]}>
                <View style={[styles.sectionHeaderWrap, { flexWrap: 'wrap', gap: 8 }]}>
                  <Text
                      style={[
                        styles.subHeading,
                        { color: colors.primary, marginBottom: 0, flexShrink: 1 },
                      ]}
                  >
                    Hồ sơ của bạn & Biệt danh chung
                  </Text>
                  {onOpenFullProfile && (
                      <Pressable
                          style={[styles.inlineActionChip, { backgroundColor: colors.primaryContainer }]}
                          onPress={() => {
                            onClose();
                            onOpenFullProfile?.();
                          }}
                      >
                        <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: colors.onPrimaryContainer,
                            }}
                        >
                          Phiếu hẹn & Ghi chú ▸
                        </Text>
                      </Pressable>
                  )}
                </View>

                <View
                    style={[
                      styles.funBox,
                      {
                        backgroundColor: colors.surfaceVariant,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 14,
                        marginTop: 6,
                      },
                    ]}
                >
                  <Pressable
                      onPress={() => void handlePickMyAvatar()}
                      disabled={pickingAvatar}
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 30,
                        backgroundColor: colors.primaryContainer,
                        justifyContent: 'center',
                        alignItems: 'center',
                        overflow: 'hidden',
                      }}
                  >
                    {pickingAvatar ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                    ) : myProfile.avatarUri ? (
                        <Image
                            source={{ uri: myProfile.avatarUri }}
                            style={{ width: '100%', height: '100%' }}
                        />
                    ) : (
                        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.primary }}>
                          {avatarInitial}
                        </Text>
                    )}
                  </Pressable>

                  <View style={{ flex: 1 }}>
                    <Text
                        style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}
                        numberOfLines={1}
                    >
                      {user?.fullName || myProfile.nickname}
                    </Text>
                    <Text
                        style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}
                        numberOfLines={1}
                    >
                      Email: {user?.email || 'Đã xác thực'}
                    </Text>
                    <Pressable
                        onPress={() => void handlePickMyAvatar()}
                        disabled={pickingAvatar}
                        hitSlop={6}
                    >
                      <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: colors.primary,
                            marginTop: 6,
                          }}
                      >
                        {pickingAvatar ? 'Đang tải ảnh lên...' : 'Chạm để đổi ảnh đại diện'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Họ và tên tài khoản
                </Text>
                <TextInput
                    style={[
                      styles.inputBox,
                      { borderColor: colors.outline, color: colors.textPrimary },
                    ]}
                    value={editFullName}
                    onChangeText={setEditFullName}
                    placeholder="Nhập họ tên của bạn"
                    placeholderTextColor={colors.textSecondary}
                />

                <View
                    style={[
                      styles.twoColFormRow,
                      isSmallScreen && { flexDirection: 'column', gap: 0 },
                    ]}
                >
                  <View style={styles.colItem}>
                    <Text
                        style={[styles.fieldLabel, { color: colors.textSecondary }]}
                        numberOfLines={1}
                    >
                      Biệt danh của bạn
                    </Text>
                    <TextInput
                        style={[
                          styles.inputBox,
                          { borderColor: colors.outline, color: colors.textPrimary },
                        ]}
                        value={editMyNickname}
                        onChangeText={setEditMyNickname}
                        placeholder="VD: Anh / Em"
                        placeholderTextColor={colors.textSecondary}
                    />
                  </View>

                  <View style={styles.colItem}>
                    <Text
                        style={[styles.fieldLabel, { color: colors.textSecondary }]}
                        numberOfLines={1}
                    >
                      Biệt danh người thương
                    </Text>
                    <TextInput
                        style={[
                          styles.inputBox,
                          { borderColor: colors.outline, color: colors.textPrimary },
                        ]}
                        value={editPartnerNickname}
                        onChangeText={setEditPartnerNickname}
                        placeholder="VD: Bé Yêu"
                        placeholderTextColor={colors.textSecondary}
                    />
                  </View>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Dòng trạng thái
                </Text>
                <TextInput
                    style={[
                      styles.inputBox,
                      { borderColor: colors.outline, color: colors.textPrimary },
                    ]}
                    value={editStatusText}
                    onChangeText={setEditStatusText}
                    placeholder="VD: Đang nhớ đằng ấy..."
                    placeholderTextColor={colors.textSecondary}
                />

                <View
                    style={[
                      styles.twoColRow,
                      isSmallScreen && { flexDirection: 'column' },
                    ]}
                >
                  <Pressable
                      style={[styles.primaryBtn, { backgroundColor: colors.primary, flex: 1.2 }]}
                      onPress={() => void handleSaveUserAccountInfo()}
                      disabled={savingUserInfo}
                  >
                    {savingUserInfo ? (
                        <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                        <Text
                            style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}
                            numberOfLines={1}
                        >
                          Lưu biệt danh chung
                        </Text>
                    )}
                  </Pressable>

                  <Pressable
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: colors.surfaceVariant, flex: 1 },
                      ]}
                      onPress={() => setShowPasswordForm((prev) => !prev)}
                  >
                    <Text
                        style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 13 }}
                        numberOfLines={1}
                    >
                      {showPasswordForm ? 'Ẩn mật khẩu' : 'Đổi mật khẩu'}
                    </Text>
                  </Pressable>
                </View>

                {showPasswordForm && (
                    <View
                        style={[
                          styles.funBox,
                          { backgroundColor: colors.surfaceVariant, marginTop: 12, marginBottom: 0 },
                        ]}
                    >
                      <TextInput
                          style={[
                            styles.inputBox,
                            {
                              borderColor: colors.outline,
                              color: colors.textPrimary,
                              backgroundColor: colors.surface,
                            },
                          ]}
                          placeholder="Mật khẩu hiện tại"
                          placeholderTextColor={colors.textSecondary}
                          secureTextEntry
                          value={currentPassword}
                          onChangeText={setCurrentPassword}
                      />
                      <TextInput
                          style={[
                            styles.inputBox,
                            {
                              borderColor: colors.outline,
                              color: colors.textPrimary,
                              backgroundColor: colors.surface,
                            },
                          ]}
                          placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                          placeholderTextColor={colors.textSecondary}
                          secureTextEntry
                          value={newPassword}
                          onChangeText={setNewPassword}
                      />
                      <Pressable
                          style={[
                            styles.primaryBtn,
                            {
                              backgroundColor: colors.textPrimary,
                              flexGrow: 0,
                              flexShrink: 0,
                              flexBasis: 'auto',
                              alignSelf: 'stretch',
                              opacity: changingPassword ? 0.7 : 1,
                            },
                          ]}
                          disabled={changingPassword}
                          onPress={() => void handleChangePassword()}
                      >
                        {changingPassword ? (
                            <ActivityIndicator size="small" color={colors.surface} />
                        ) : (
                            <Text style={{ color: colors.surface, fontWeight: '700', fontSize: 13 }}>
                              Xác nhận đổi mật khẩu
                            </Text>
                        )}
                      </Pressable>
                    </View>
                )}
              </View>

              {/* MỤC 2: QUỸ CHUNG MOMO */}
              <View style={[styles.settingsGroupBox, { borderColor: colors.borderSubtle }]}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[styles.subHeading, { color: '#A50064', marginBottom: 4 }]}>
                      Quỹ chung MoMo cặp đôi
                    </Text>
                    <Text
                        style={[
                          styles.helperSubText,
                          { color: colors.textSecondary, marginBottom: 0 },
                        ]}
                    >
                      Bật để tích hợp nạp/rút và tự tính % theo số tiền MoMo trong mục Mục tiêu.
                    </Text>
                  </View>
                  <View
                      style={{
                        flexShrink: 0,
                        minWidth: 52,
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                      }}
                  >
                    <Switch
                        value={momoEnabled}
                        onValueChange={(val) => void handleToggleMomoEnabled(val)}
                        trackColor={{ false: colors.outline, true: '#F472B6' }}
                        thumbColor={momoEnabled ? '#A50064' : '#F8FAFC'}
                    />
                  </View>
                </View>
                <Pressable
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: '#FFF0F6',
                        borderWidth: 1,
                        borderColor: '#F472B6',
                        marginBottom: 12,
                        alignSelf: 'stretch',
                        opacity: decodingQr ? 0.7 : 1,
                      },
                    ]}
                    disabled={decodingQr}
                    onPress={() => void handlePickMomoQrImage()}
                >
                  {decodingQr ? (
                      <ActivityIndicator size="small" color="#A50064" />
                  ) : (
                      <Text style={{ color: '#A50064', fontWeight: '700', fontSize: 12 }}>
                        📷 Tải ảnh QR MoMo để lấy thông tin quỹ tự động
                      </Text>
                  )}
                </Pressable>

                {Boolean(momoPhone) && (
                    <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          backgroundColor: '#FFF0F6',
                          padding: 10,
                          borderRadius: 12,
                          marginBottom: 10,
                        }}
                    >
                      <Image
                          source={{
                            uri: buildDynamicMomoQrUrl({
                              bankBin: qrBankBin || '971025',
                              accountNo: momoPhone,
                              accountName: qrAccountName || momoHolder,
                              amount: 0,
                              note: 'Quy chung LoveVault',
                            }),
                          }}
                          style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: '#FFFFFF' }}
                          resizeMode="contain"
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#A50064' }}>
                          MÃ QR QUỸ CHUNG ĐANG HOẠT ĐỘNG
                        </Text>
                        <Text style={{ fontSize: 12, color: '#1E293B', fontWeight: '600', marginTop: 2 }}>
                          {qrAccountName || momoHolder} • {momoPhone}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          Hỗ trợ quét từ MoMo & mọi app Ngân hàng
                        </Text>
                      </View>
                    </View>
                )}
                {momoEnabled ? (
                    <View style={{ marginTop: 12 }}>
                      <View
                          style={[
                            styles.twoColFormRow,
                            isSmallScreen && { flexDirection: 'column', gap: 0 },
                          ]}
                      >
                        <View style={styles.colItem}>
                          <Text
                              style={[styles.fieldLabel, { color: colors.textSecondary }]}
                              numberOfLines={1}
                          >
                            SĐT / Mã QR MoMo
                          </Text>
                          <TextInput
                              style={[
                                styles.inputBox,
                                { borderColor: colors.outline, color: colors.textPrimary },
                              ]}
                              value={momoPhone}
                              onChangeText={(txt) =>
                                  setMomoPhone(txt.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
                              }
                              autoCapitalize="characters"
                              maxLength={25}
                              placeholder="0901234567 hoặc PSG..."
                              placeholderTextColor={colors.textSecondary}
                          />
                        </View>
                        <View style={styles.colItem}>
                          <Text
                              style={[styles.fieldLabel, { color: colors.textSecondary }]}
                              numberOfLines={1}
                          >
                            Tên hiển thị Quỹ
                          </Text>
                          <TextInput
                              style={[
                                styles.inputBox,
                                { borderColor: colors.outline, color: colors.textPrimary },
                              ]}
                              value={momoHolder}
                              onChangeText={setMomoHolder}
                              placeholder="Quỹ hai đứa"
                              placeholderTextColor={colors.textSecondary}
                          />
                        </View>
                      </View>

                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                        Link Quỹ nhóm MoMo / Link nhận tiền (Tùy chọn)
                      </Text>
                      <TextInput
                          style={[
                            styles.inputBox,
                            { borderColor: colors.outline, color: colors.textPrimary },
                          ]}
                          value={momoLink}
                          onChangeText={setMomoLink}
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder="https://me.momo.vn/..."
                          placeholderTextColor={colors.textSecondary}
                      />

                      <Pressable
                          style={[
                            styles.primaryBtn,
                            {
                              backgroundColor: '#A50064',
                              flexGrow: 0,
                              flexShrink: 0,
                              flexBasis: 'auto',
                              alignSelf: 'stretch',
                              opacity: savingMomo ? 0.7 : 1,
                            },
                          ]}
                          disabled={savingMomo}
                          onPress={() => void handleSaveMomoConfig()}
                      >
                        {savingMomo ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                              Lưu liên kết Quỹ MoMo
                            </Text>
                        )}
                      </Pressable>
                    </View>
                ) : (
                    <View
                        style={[
                          styles.funBox,
                          { backgroundColor: colors.surfaceVariant, marginTop: 10, marginBottom: 0 },
                        ]}
                    >
                      <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                        Tính năng Quỹ chung MoMo đang tắt. Các mục tiêu chung sẽ hiển thị theo đơn vị thông thường.
                      </Text>
                    </View>
                )}
              </View>

              {/* NHÓM BIỂU TƯỢNG TƯƠNG TÁC CHUNG */}
              <View style={[styles.settingsGroupBox, { borderColor: colors.borderSubtle }]}>
                <Text style={[styles.subHeading, { color: colors.textPrimary }]}>
                  Biểu tượng tương tác chung
                </Text>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {HEART_SKINS.map((skin) => {
                    const active = socialPrefs.heartBoxSkin === skin;
                    return (
                        <Pressable
                            key={skin}
                            style={[
                              styles.heartSkinSettingBtn,
                              {
                                flex: 1,
                                minWidth: 44,
                                width: undefined,
                                borderColor: colors.outline,
                                backgroundColor: colors.surfaceVariant,
                              },
                              active && {
                                backgroundColor: colors.primaryContainer,
                                borderColor: colors.primary,
                              },
                            ]}
                            onPress={() => {
                              void Haptics.selectionAsync().catch(() => {});
                              void updateSocialPrefs({ heartBoxSkin: skin });
                            }}
                        >
                          <Text style={{ fontSize: 18 }}>{skin}</Text>
                        </Pressable>
                    );
                  })}
                </View>

                <View style={[styles.chipWrap, { marginTop: 4 }]}>
                  {HEART_ANIM_STYLES.map((st) => {
                    const active = socialPrefs.heartAnimationStyle === st.id;
                    return (
                        <Pressable
                            key={st.id}
                            style={[
                              styles.optionPill,
                              { borderColor: colors.outline },
                              active && {
                                backgroundColor: colors.textPrimary,
                                borderColor: colors.textPrimary,
                              },
                            ]}
                            onPress={() => {
                              void Haptics.selectionAsync().catch(() => {});
                              void updateSocialPrefs({ heartAnimationStyle: st.id });
                            }}
                        >
                          <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '600',
                                color: active ? colors.surface : colors.textPrimary,
                              }}
                          >
                            {st.label}
                          </Text>
                        </Pressable>
                    );
                  })}
                </View>

                <View style={styles.switchRow}>
                  <Text
                      style={{ color: colors.textPrimary, fontSize: 13, flex: 1, paddingRight: 8 }}
                  >
                    Hiệu ứng chuyển động khi chạm
                  </Text>
                  <Switch
                      value={enableHeroParticles}
                      onValueChange={(val) => void updateAppearance({ enableHeroParticles: val })}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text
                      style={{ color: colors.textPrimary, fontSize: 13, flex: 1, paddingRight: 8 }}
                  >
                    Rung phản hồi xúc giác
                  </Text>
                  <Switch
                      value={socialPrefs.heartTapHaptics}
                      onValueChange={(val) => void updateSocialPrefs({ heartTapHaptics: val })}
                  />
                </View>
              </View>

              {/* NHÓM THÔNG BÁO */}
              <View style={[styles.settingsGroupBox, { borderColor: colors.borderSubtle }]}>
                <Text style={[styles.subHeading, { color: colors.textPrimary }]}>Thông báo</Text>

                <View style={styles.switchRow}>
                  <Text
                      style={{
                        color: colors.textPrimary,
                        fontSize: 13,
                        fontWeight: '600',
                        flex: 1,
                        paddingRight: 8,
                      }}
                  >
                    Cho phép thông báo
                  </Text>
                  <Switch
                      value={notificationPrefs.masterEnabled}
                      onValueChange={(val) => void handleToggleMasterNotif(val)}
                  />
                </View>

                {notificationPrefs.masterEnabled && Platform.OS === 'web' && (
                    <Pressable
                        style={[
                          styles.secondaryBtn,
                          {
                            backgroundColor: colors.primaryContainer,
                            marginTop: 6,
                            marginBottom: 10,
                            alignSelf: 'stretch',
                            opacity: activatingPush ? 0.7 : 1,
                          },
                        ]}
                        disabled={activatingPush}
                        onPress={() => void handleActivateDevicePush()}
                    >
                      {activatingPush ? (
                          <ActivityIndicator size="small" color={colors.onPrimaryContainer} />
                      ) : (
                          <Text
                              style={{
                                color: colors.onPrimaryContainer,
                                fontSize: 12,
                                fontWeight: '700',
                              }}
                          >
                            🔔 Kích hoạt thông báo đẩy trên thiết bị này
                          </Text>
                      )}
                    </Pressable>
                )}

                {notificationPrefs.masterEnabled && (
                    <>
                      <View style={styles.switchRow}>
                        <Text
                            style={{
                              color: colors.textPrimary,
                              fontSize: 13,
                              flex: 1,
                              paddingRight: 8,
                            }}
                        >
                          Làm mới lời nhắc tự động mỗi ngày
                        </Text>
                        <Switch
                            value={notificationPrefs.enableAiFunnyTone}
                            onValueChange={(val) =>
                                void updateNotificationPrefs({ enableAiFunnyTone: val })
                            }
                        />
                      </View>

                      <View style={styles.switchRow}>
                        <Text
                            style={{
                              color: colors.textPrimary,
                              fontSize: 13,
                              flex: 1,
                              paddingRight: 8,
                            }}
                        >
                          Nhắc ngày kỷ niệm & sinh nhật
                        </Text>
                        <Switch
                            value={notificationPrefs.enableAnniversary}
                            onValueChange={(val) => {
                              void updateNotificationPrefs({
                                enableAnniversary: val,
                                enableBirthday: val,
                              });
                            }}
                        />
                      </View>

                      <View style={styles.switchRow}>
                        <Text
                            style={{
                              color: colors.textPrimary,
                              fontSize: 13,
                              flex: 1,
                              paddingRight: 8,
                            }}
                        >
                          Ẩn nội dung chi tiết trên màn hình khóa
                        </Text>
                        <Switch
                            value={notificationPrefs.hideLockScreenContent}
                            onValueChange={(val) =>
                                void updateNotificationPrefs({ hideLockScreenContent: val })
                            }
                        />
                      </View>
                    </>
                )}
              </View>

              {/* NHÓM GIAO DIỆN & HÌNH NỀN CHUNG CỦA PHÒNG */}
              <View style={[styles.settingsGroupBox, { borderColor: colors.borderSubtle }]}>
                <Text style={[styles.subHeading, { color: colors.textPrimary }]}>
                  Giao diện & Hình nền chung của phòng
                </Text>

                <View style={styles.chipWrap}>
                  {(['ROSE', 'VIOLET', 'PASTEL', 'MIDNIGHT'] as ThemePreset[]).map((preset) => (
                      <Pressable
                          key={preset}
                          style={[
                            styles.optionPill,
                            { borderColor: colors.outline },
                            themePreset === preset && {
                              backgroundColor: colors.primary,
                              borderColor: colors.primary,
                            },
                          ]}
                          onPress={() => void updateAppearance({ themePreset: preset })}
                      >
                        <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '600',
                              color: themePreset === preset ? '#FFF' : colors.textPrimary,
                            }}
                        >
                          {preset === 'ROSE'
                              ? 'Hồng'
                              : preset === 'VIOLET'
                                  ? 'Tím'
                                  : preset === 'PASTEL'
                                      ? 'Pastel'
                                      : 'Đêm'}
                        </Text>
                      </Pressable>
                  ))}
                </View>

                <View style={styles.chipWrap}>
                  {(['LIGHT', 'DARK', 'SYSTEM'] as ColorMode[]).map((mode) => (
                      <Pressable
                          key={mode}
                          style={[
                            styles.optionPill,
                            { borderColor: colors.outline },
                            colorMode === mode && {
                              backgroundColor: colors.surfaceVariant,
                              borderColor: colors.primary,
                            },
                          ]}
                          onPress={() => void updateAppearance({ colorMode: mode })}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary }}>
                          {mode === 'LIGHT' ? 'Sáng' : mode === 'DARK' ? 'Tối' : 'Theo hệ thống'}
                        </Text>
                      </Pressable>
                  ))}
                </View>

                <View
                    style={[
                      styles.twoColRow,
                      { marginVertical: 6 },
                      isSmallScreen && { flexDirection: 'column' },
                    ]}
                >
                  <Pressable
                      style={[
                        styles.secondaryBtn,
                        {
                          backgroundColor: colors.surfaceVariant,
                          flex: 1,
                          opacity: updatingWallpaper ? 0.6 : 1,
                        },
                      ]}
                      disabled={updatingWallpaper}
                      onPress={() => void pickWallpaper()}
                  >
                    {updatingWallpaper ? (
                        <ActivityIndicator size="small" color={colors.textPrimary} />
                    ) : (
                        <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                          Chọn ảnh nền chung
                        </Text>
                    )}
                  </Pressable>
                  <Pressable
                      style={[
                        styles.secondaryBtn,
                        {
                          backgroundColor: colors.surfaceVariant,
                          flex: 1,
                          opacity: updatingWallpaper ? 0.6 : 1,
                        },
                      ]}
                      disabled={updatingWallpaper}
                      onPress={() => void handleRemoveWallpaper()}
                  >
                    <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                      Xóa ảnh nền chung
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.switchRow}>
                  <Text
                      style={{ color: colors.textPrimary, fontSize: 13, flex: 1, paddingRight: 8 }}
                  >
                    Tính ngày bắt đầu là ngày thứ 1
                  </Text>
                  <Switch
                      value={countFromOne}
                      onValueChange={(val) => void updateAppearance({ countFromOne: val })}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text
                      style={{ color: colors.textPrimary, fontSize: 13, flex: 1, paddingRight: 8 }}
                  >
                    Hiển thị theo Năm, Tháng, Ngày
                  </Text>
                  <Switch
                      value={counterStyle === 'YMD_BREAKDOWN'}
                      onValueChange={(val) =>
                          void updateAppearance({
                            counterStyle: val ? 'YMD_BREAKDOWN' : 'DAYS_ONLY',
                          })
                      }
                  />
                </View>
              </View>

              {/* NHÓM BẢO MẬT & ĐỒNG BỘ DỮ LIỆU PHÒNG */}
              <View
                  style={[
                    styles.settingsGroupBox,
                    { borderColor: colors.borderSubtle, borderBottomWidth: 0, marginBottom: 0 },
                  ]}
              >
                <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                      gap: 8,
                    }}
                >
                  <Text style={[styles.subHeading, { color: colors.textPrimary, marginBottom: 0 }]}>
                    Bảo mật & Đồng bộ phòng chung
                  </Text>
                  {Boolean(appPinCode) && (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                        🔒 Đang bật PIN
                      </Text>
                  )}
                </View>

                <View style={[styles.twoColRow, { marginBottom: appPinCode ? 8 : 12 }]}>
                  <TextInput
                      style={[
                        styles.inputBox,
                        {
                          borderColor: colors.outline,
                          color: colors.textPrimary,
                          flex: 1,
                          marginBottom: 0,
                        },
                      ]}
                      placeholder={appPinCode ? 'Nhập mã PIN 4 số mới' : 'Mã PIN 4 số (riêng máy bạn)'}
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="number-pad"
                      maxLength={4}
                      secureTextEntry
                      value={pinInput}
                      onChangeText={(txt) => setPinInput(txt.replace(/[^0-9]/g, ''))}
                  />
                  <Pressable
                      style={[
                        styles.primaryBtn,
                        {
                          backgroundColor: colors.textPrimary,
                          flexGrow: 0,
                          flexShrink: 0,
                          flexBasis: 'auto',
                          minWidth: 96,
                          paddingHorizontal: 18,
                        },
                      ]}
                      onPress={() => void handleSavePin()}
                  >
                    <Text
                        numberOfLines={1}
                        style={{ color: colors.surface, fontSize: 13, fontWeight: '600' }}
                    >
                      {appPinCode ? 'Đổi PIN' : 'Đặt khóa'}
                    </Text>
                  </Pressable>
                </View>

                {Boolean(appPinCode) && (
                    <Pressable
                        style={[
                          styles.secondaryBtn,
                          {
                            backgroundColor: colors.surfaceVariant,
                            alignSelf: 'stretch',
                            marginBottom: 12,
                          },
                        ]}
                        onPress={handleDisablePin}
                    >
                      <Text style={{ color: colors.error, fontSize: 12, fontWeight: '600' }}>
                        Tắt khóa mã PIN trên thiết bị này
                      </Text>
                    </Pressable>
                )}

                <View
                    style={[
                      styles.twoColRow,
                      { marginBottom: 10 },
                      isSmallScreen && { flexDirection: 'column' },
                    ]}
                >
                  <Pressable
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: colors.surfaceVariant, flex: 1 },
                      ]}
                      disabled={exporting}
                      onPress={() => void handleBackup()}
                  >
                    {exporting ? (
                        <ActivityIndicator size="small" color={colors.textPrimary} />
                    ) : (
                        <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                          Gửi dữ liệu phòng
                        </Text>
                    )}
                  </Pressable>

                  <Pressable
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: colors.primaryContainer, flex: 1 },
                      ]}
                      onPress={() => setShowImportBox((prev) => !prev)}
                  >
                    <Text
                        style={{ color: colors.onPrimaryContainer, fontSize: 12, fontWeight: '700' }}
                    >
                      Nhận dữ liệu phòng
                    </Text>
                  </Pressable>
                </View>

                {showImportBox && (
                    <View
                        style={[
                          styles.funBox,
                          { backgroundColor: colors.surfaceVariant, marginBottom: 12 },
                        ]}
                    >
                      <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: colors.textPrimary,
                            marginBottom: 8,
                            lineHeight: 18,
                          }}
                      >
                        Dán nội dung JSON từ máy người thương gửi sang để đồng bộ tức thì mọi thứ trong phòng:
                      </Text>
                      <TextInput
                          style={[
                            styles.inputBox,
                            styles.multilineInput,
                            {
                              borderColor: colors.outline,
                              color: colors.textPrimary,
                              backgroundColor: colors.surface,
                            },
                          ]}
                          multiline
                          placeholder='{"anniversaryDate": "2025-11-25", "heroWallpaperUri": "...", "events": [...]}'
                          placeholderTextColor={colors.textSecondary}
                          value={importJsonText}
                          onChangeText={setImportJsonText}
                      />
                      <Pressable
                          style={[
                            styles.primaryBtn,
                            {
                              backgroundColor: colors.primary,
                              flexGrow: 0,
                              flexShrink: 0,
                              flexBasis: 'auto',
                              alignSelf: 'stretch',
                            },
                          ]}
                          onPress={() => void handleConfirmImport()}
                          disabled={importing}
                      >
                        {importing ? (
                            <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                              Xác nhận đồng bộ dữ liệu phòng
                            </Text>
                        )}
                      </Pressable>
                    </View>
                )}

                <Pressable
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.errorContainer,
                        flexGrow: 0,
                        flexShrink: 0,
                        flexBasis: 'auto',
                        alignSelf: 'stretch',
                        marginTop: 16,
                        borderWidth: 1,
                        borderColor: colors.error,
                        opacity: deletingAccount ? 0.7 : 1,
                      },
                    ]}
                    disabled={deletingAccount}
                    onPress={handleDeleteAccount}
                >
                  {deletingAccount ? (
                      <ActivityIndicator size="small" color={colors.error} />
                  ) : (
                      <Text style={{ color: colors.error, fontSize: 13, fontWeight: '600' }}>
                        Xóa tài khoản
                      </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>

            <View style={[styles.actionFooter, { borderTopColor: colors.borderSubtle }]}>
              <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đăng xuất"
                  style={[styles.secondaryBtn, { backgroundColor: colors.surfaceVariant, flex: 0.8 }]}
                  onPress={handleConfirmLogout}
              >
                <Text style={{ color: colors.error, fontWeight: '600', fontSize: 13 }}>
                  Đăng xuất
                </Text>
              </Pressable>
              <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng cài đặt"
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: colors.primary,
                      flex: 1.6,
                      shadowColor: colors.primary,
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.35,
                      shadowRadius: 8,
                      elevation: 6,
                    },
                  ]}
                  onPress={onClose}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Đóng</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
  );
};