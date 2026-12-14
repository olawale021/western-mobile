import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { addressApi, type AddressDetails, type AddressSuggestion } from '../../services/orgAdmin';

/**
 * Address input with Google Places suggestions. Same behaviour as the address
 * field in bookanizer-mobile and on the admin web.
 *
 * Suggestions come from our server (Places API (New), Nigeria only), so no
 * Google key ships in the app. Picking one hands back street / city / state /
 * coordinates via `onSelect`. If suggestions are off on the server it behaves
 * as a plain text input.
 *
 * The parent ScrollView should set `keyboardShouldPersistTaps="handled"` so
 * tapping a suggestion doesn't first just dismiss the keyboard.
 */
interface Props {
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  inputStyle?: StyleProp<TextStyle>;
  onSelect?: (details: AddressDetails) => void;
  maxLength?: number;
}

const newSession = () => `addr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export default function AddressAutocompleteInput({
  value,
  onChangeText,
  placeholder = 'Start typing an address...',
  inputStyle,
  onSelect,
  maxLength,
}: Props) {
  const { colors } = useTheme();
  const [predictions, setPredictions] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Turned off for the rest of the screen if the server has no Places key.
  const enabled = useRef(true);
  // One Google session per search-and-pick, so the pair is billed once.
  const session = useRef(newSession());
  const requestId = useRef(0);

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  const fetchPredictions = (query: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!enabled.current || query.trim().length < 3) {
      requestId.current += 1;
      setPredictions([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const id = ++requestId.current;
      setLoading(true);
      const res = await addressApi.suggest(query.trim(), session.current);
      if (id !== requestId.current) return;
      setLoading(false);
      if (res.success && res.data) {
        enabled.current = res.data.enabled;
        setPredictions(res.data.suggestions);
        setOpen(res.data.suggestions.length > 0);
      } else {
        setPredictions([]);
        setOpen(false);
      }
    }, 300);
  };

  const handleSelect = async (p: AddressSuggestion) => {
    requestId.current += 1;
    onChangeText(p.description);
    setPredictions([]);
    setOpen(false);
    Keyboard.dismiss();

    const sessionToken = session.current;
    // A pick closes the Google session; the next typing starts a new one.
    session.current = newSession();
    if (!onSelect) return;
    setLoading(true);
    const res = await addressApi.details(p.place_id, sessionToken);
    setLoading(false);
    if (res.success && res.data) onSelect(res.data);
  };

  return (
    <View style={{ position: 'relative' }}>
      <TextInput
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        value={value}
        onChangeText={(next) => {
          onChangeText(next);
          fetchPredictions(next);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        autoCorrect={false}
        maxLength={maxLength}
        style={[inputStyle, { paddingRight: 40 }]}
      />
      {loading && (
        <ActivityIndicator size="small" color={colors.bookanizerOrange} style={{ position: 'absolute', right: 12, top: 14 }} />
      )}
      {open && predictions.length > 0 && (
        <View
          style={{
            marginTop: 4,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.08,
            shadowRadius: 6,
            elevation: 6,
          }}
        >
          {predictions.map((p, idx) => (
            <TouchableOpacity
              key={p.place_id}
              activeOpacity={0.6}
              onPress={() => handleSelect(p)}
              accessibilityRole="button"
              accessibilityLabel={p.description}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderBottomWidth: idx < predictions.length - 1 ? 1 : 0,
                borderBottomColor: colors.divider,
              }}
            >
              <Text style={{ color: colors.textPrimary, fontSize: 14, lineHeight: 20 }} numberOfLines={1}>
                {p.main_text}
              </Text>
              {!!p.secondary_text && (
                <Text style={{ color: colors.textTertiary, fontSize: 12, lineHeight: 18 }} numberOfLines={1}>
                  {p.secondary_text}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
