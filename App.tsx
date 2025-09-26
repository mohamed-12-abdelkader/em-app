/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, BackHandler, Linking, Modal, PermissionsAndroid, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, View} from 'react-native';
import { OneSignal, NotificationClickEvent, UserChangedState } from 'react-native-onesignal';
import {WebView} from 'react-native-webview';

const APP_ID = '990534fa-ac86-4dc9-bbe1-42111316cc53';
const BASE_URL = 'https://e-monline.online/';

type NotificationData = {
  type?: string;
  course_id?: number | string;
  lecture_id?: number | string | null;
  post_id?: number | string;
  group_id?: number | string;
  comment_id?: number | string;
  url?: string;
};

function buildUrlFromData(data: NotificationData): string {
  if (!data) {
    return BASE_URL;
  }
  if (data.url) {
    return data.url.startsWith('http') ? data.url : `${BASE_URL.replace(/\/$/, '')}/${data.url.replace(/^\//, '')}`;
  }
  const courseId = data.course_id;
  const lectureId = data.lecture_id;
  if ((data.type === 'lecture_added' || data.type === 'course') && courseId && !lectureId) {
    return `${BASE_URL}course/${courseId}`;
  }
  if (courseId && lectureId) {
    return `${BASE_URL}course/${courseId}/lecture/${lectureId}`;
  }
  if (data.post_id) {
    return `${BASE_URL}post/${data.post_id}`;
  }
  if (data.group_id) {
    return `${BASE_URL}group/${data.group_id}`;
  }
  if (data.comment_id && courseId) {
    return `${BASE_URL}course/${courseId}?comment=${data.comment_id}`;
  }
  return `${BASE_URL}notifications`;
}

const injectedGetUserScript = `
  (function() {
    function getFromStorageSafe(key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    }
    const candidateKeys = ['user_id', 'uid', 'auth_user_id', 'external_user_id'];
    let userId = null;
    for (var i = 0; i < candidateKeys.length; i++) {
      var v = getFromStorageSafe(candidateKeys[i]);
      if (v) { userId = v; break; }
    }
    const tokenKeys = ['auth_token', 'token', 'access_token'];
    let token = null;
    for (var j = 0; j < tokenKeys.length; j++) {
      var t = getFromStorageSafe(tokenKeys[j]);
      if (t) { token = t; break; }
    }
    const payload = { type: 'USER_INFO', userId: userId, token: token };
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  })();
`;

function App(): JSX.Element {
  const webviewRef = useRef<WebView>(null);
  const [currentUrl, setCurrentUrl] = useState(BASE_URL);
  const [onesignalDeviceId, setOnesignalDeviceId] = useState<string>('');
  const [externalUserId, setExternalUserId] = useState<string>('');
  const [settingsVisible, setSettingsVisible] = useState(false);

  useEffect(() => {
    OneSignal.initialize(APP_ID);
    OneSignal.Notifications.requestPermission(true);
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
    }
    OneSignal.Notifications.addEventListener('click', (event: NotificationClickEvent) => {
      const data = (event?.notification?.additionalData || {}) as NotificationData;
      const targetUrl = buildUrlFromData(data);
      setCurrentUrl(targetUrl);
    });
    OneSignal.User.addEventListener('change', (_e: UserChangedState) => {
      OneSignal.User.getOnesignalId().then(id => {
        if (id) setOnesignalDeviceId(id);
      });
    });
    OneSignal.User.getOnesignalId().then((id) => {
      if (id) setOnesignalDeviceId(id);
    });
    return () => {
      OneSignal.Notifications.clearAll();
    };
  }, []);

  const [canGoBack, setCanGoBack] = useState(false);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (webviewRef.current && canGoBack) {
        webviewRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => back.remove();
  }, [canGoBack]);

  const onMessage = useCallback((e: any) => {
    try {
      const payload = JSON.parse(e.nativeEvent.data);
      if (payload?.type === 'USER_INFO') {
        const uid = payload.userId?.toString?.() || '';
        setExternalUserId(uid);
        if (uid) {
          OneSignal.login(uid);
          OneSignal.User.addTag('has_auth', 'true');
        } else {
          OneSignal.logout();
        }
      }
    } catch (err) {}
  }, []);

  const onNavigationStateChange = useCallback((state: { url?: string; canGoBack?: boolean }) => {
    if (state?.url) setCurrentUrl(state.url);
    if (typeof state?.canGoBack === 'boolean') setCanGoBack(state.canGoBack);
  }, []);

  const source = useMemo(() => ({ uri: currentUrl }), [currentUrl]);

  const openSettings = useCallback(() => setSettingsVisible(true), []);
  const closeSettings = useCallback(() => setSettingsVisible(false), []);

  const applyExternalUserId = useCallback(() => {
    if (externalUserId) {
      OneSignal.login(externalUserId);
    } else {
      OneSignal.logout();
    }
    Alert.alert('Saved', 'External user id updated');
  }, [externalUserId]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={'dark-content'} />
      <View style={styles.topBar}>
        <Text numberOfLines={1} style={styles.title}>EM Academy</Text>
        <Pressable onPress={openSettings} style={styles.settingsBtn}>
          <Text style={styles.settingsText}>Settings</Text>
        </Pressable>
      </View>
      <WebView
        ref={webviewRef}
        source={source}
        sharedCookiesEnabled
        javaScriptEnabled
        domStorageEnabled
        onNavigationStateChange={onNavigationStateChange}
        onMessage={onMessage}
        originWhitelist={["*"]}
        startInLoadingState
        injectedJavaScript={injectedGetUserScript}
        onLoadEnd={() => {
          try { webviewRef.current?.injectJavaScript(injectedGetUserScript); } catch (e) {}
        }}
      />

      <Modal visible={settingsVisible} animationType="slide" onRequestClose={closeSettings}>
        <SafeAreaView style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Settings</Text>
          <Text style={styles.label}>OneSignal Device ID</Text>
          <Text selectable style={styles.value}>{onesignalDeviceId || 'Loading...'}</Text>

          <Text style={styles.label}>External User ID</Text>
          <TextInput
            placeholder="Enter user id"
            value={externalUserId}
            onChangeText={setExternalUserId}
            style={styles.input}
          />
          <View style={styles.row}>
            <Pressable onPress={applyExternalUserId} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Save</Text>
            </Pressable>
            <Pressable onPress={closeSettings} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Close</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  topBar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#ddd' },
  title: { fontSize: 16, fontWeight: '700' },
  settingsBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#111' },
  settingsText: { color: '#fff', fontSize: 12 },
  modalContainer: { flex: 1, padding: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 16 },
  label: { fontSize: 12, color: '#666', marginTop: 12 },
  value: { fontSize: 12, color: '#111', marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginTop: 6 },
  row: { flexDirection: 'row', marginTop: 16 },
  // for spacing
  primaryBtn: { backgroundColor: '#007bff', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  primaryBtnText: { color: '#fff', fontWeight: '700' },
  secondaryBtn: { backgroundColor: '#eee', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, marginLeft: 12 },
  secondaryBtnText: { color: '#111', fontWeight: '600' },
});

export default App;
