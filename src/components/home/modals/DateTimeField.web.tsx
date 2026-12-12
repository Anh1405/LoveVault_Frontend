// src/components/home/modals/DateTimeField.web.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../../constants/theme';

export interface DateTimeFieldProps {
    visible: boolean;
    mode: 'date' | 'time';
    value: Date;
    onChange: (next: Date) => void;
    onClose: () => void;
    minimumDate?: Date;
    maximumDate?: Date;
    title?: string;
    colors: ThemeColors;
}

const isValidDate = (d?: Date): d is Date =>
    d instanceof Date && !Number.isNaN(d.getTime());

const pad = (n: number) => String(n).padStart(2, '0');
const fmtDate = (d: Date) => {
    const safe = isValidDate(d) ? d : new Date();
    return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}`;
};
const fmtTime = (d: Date) => {
    const safe = isValidDate(d) ? d : new Date();
    return `${pad(safe.getHours())}:${pad(safe.getMinutes())}`;
};

export const DateTimeField: React.FC<DateTimeFieldProps> = ({
                                                                visible,
                                                                mode,
                                                                value,
                                                                onChange,
                                                                onClose,
                                                                minimumDate,
                                                                maximumDate,
                                                                title,
                                                                colors,
                                                            }) => {
    const [draft, setDraft] = useState('');
    const prevVisibleRef = useRef(false);

    // Chỉ khởi tạo giá trị nháp đúng lúc hộp thoại vừa mở (false -> true),
    // tránh bị reset khi ProfileModal re-render và truyền object Date mới.
    useEffect(() => {
        if (visible && !prevVisibleRef.current) {
            setDraft(mode === 'date' ? fmtDate(value) : fmtTime(value));
        }
        prevVisibleRef.current = visible;
    }, [visible, mode, value]);

    const confirm = () => {
        if (draft) {
            if (mode === 'date') {
                const [y, m, d] = draft.split('-').map(Number);
                if (y && m && d) {
                    // Dựng mới trực tiếp theo giờ địa phương để không lệch UTC và không bị Invalid Date
                    onChange(new Date(y, m - 1, d));
                }
            } else {
                const [h, min] = draft.split(':').map(Number);
                if (!Number.isNaN(h) && !Number.isNaN(min)) {
                    const base = isValidDate(value) ? new Date(value.getTime()) : new Date();
                    base.setHours(h, min, 0, 0);
                    onChange(base);
                }
            }
        }
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View
                style={{
                    flex: 1,
                    backgroundColor: colors.backdrop,
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: 24,
                }}
            >
                {/* Tách riêng lớp nền bấm đóng để không bọc <Pressable> đè lên <input> */}
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

                <View
                    style={{
                        width: '100%',
                        maxWidth: 340,
                        borderRadius: 20,
                        padding: 20,
                        backgroundColor: colors.surface,
                    }}
                >
                    <Text
                        style={{
                            fontSize: 16,
                            fontWeight: '800',
                            color: colors.textPrimary,
                            marginBottom: 14,
                        }}
                    >
                        {title || (mode === 'date' ? 'Chọn ngày' : 'Chọn giờ')}
                    </Text>

                    <input
                        type={mode}
                        value={draft}
                        min={mode === 'date' && isValidDate(minimumDate) ? fmtDate(minimumDate) : undefined}
                        max={mode === 'date' && isValidDate(maximumDate) ? fmtDate(maximumDate) : undefined}
                        step={mode === 'time' ? 60 : undefined}
                        onChange={(e) => setDraft(e.target.value)}
                        style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            height: 48,
                            padding: '0 14px',
                            fontSize: 16,
                            fontFamily: 'inherit',
                            color: colors.textPrimary,
                            backgroundColor: colors.surface,
                            border: `1px solid ${colors.outline}`,
                            borderRadius: 12,
                            colorScheme: 'light dark',
                        }}
                    />

                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
                        <Pressable
                            onPress={onClose}
                            style={{
                                flex: 1,
                                height: 44,
                                borderRadius: 12,
                                justifyContent: 'center',
                                alignItems: 'center',
                                backgroundColor: colors.surfaceVariant,
                            }}
                        >
                            <Text style={{ fontWeight: '600', fontSize: 14, color: colors.textSecondary }}>
                                Hủy
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={confirm}
                            style={{
                                flex: 1,
                                height: 44,
                                borderRadius: 12,
                                justifyContent: 'center',
                                alignItems: 'center',
                                backgroundColor: colors.primary,
                            }}
                        >
                            <Text style={{ fontWeight: '700', fontSize: 14, color: '#FFFFFF' }}>Xong</Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
};