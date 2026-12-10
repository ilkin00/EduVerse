import React, { useEffect } from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { usePrefs } from '../context/PrefsContext';
import { useAuth } from '../context/AuthContext';
import { RealtimeProvider, useRealtime } from '../context/RealtimeContext';
import { navigationRef, navigate } from './ref';

import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ServerSettingsScreen from '../screens/settings/ServerSettingsScreen';
import HomeScreen from '../screens/home/HomeScreen';
import NotesScreen from '../screens/notes/NotesScreen';
import NoteEditorScreen from '../screens/notes/NoteEditorScreen';
import AIScreen from '../screens/ai/AIScreen';
import RoomsScreen from '../screens/rooms/RoomsScreen';
import RoomDetailScreen from '../screens/rooms/RoomDetailScreen';
import SocialScreen from '../screens/social/SocialScreen';
import ChatScreen from '../screens/social/ChatScreen';
import UserProfileScreen from '../screens/social/UserProfileScreen';
import MoreScreen from '../screens/more/MoreScreen';
import FilesScreen from '../screens/files/FilesScreen';
import NotificationsScreen from '../screens/more/NotificationsScreen';
import AchievementsScreen from '../screens/more/AchievementsScreen';
import EditProfileScreen from '../screens/settings/EditProfileScreen';
import AppearanceScreen from '../screens/settings/AppearanceScreen';
import NotificationSettingsScreen from '../screens/settings/NotificationSettingsScreen';
import PrivacyScreen from '../screens/settings/PrivacyScreen';
import SecurityScreen from '../screens/settings/SecurityScreen';
import DataScreen from '../screens/settings/DataScreen';
import AboutScreen from '../screens/settings/AboutScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function Tabs() {
  const { t, c } = usePrefs();
  const { unreadMessages, pendingRequests, unreadNotifications } = useRealtime();
  const icons = {
    Home: ['home', 'home-outline'],
    Notes: ['document-text', 'document-text-outline'],
    AI: ['sparkles', 'sparkles-outline'],
    Rooms: ['videocam', 'videocam-outline'],
    Social: ['people', 'people-outline'],
    More: ['menu', 'menu-outline'],
  };
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={icons[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 60, paddingBottom: 6, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 10 },
        tabBarHideOnKeyboard: true,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t('nav.home') }} />
      <Tab.Screen name="Notes" component={NotesScreen} options={{ title: t('nav.notes') }} />
      <Tab.Screen name="AI" component={AIScreen} options={{ title: t('nav.ai') }} />
      <Tab.Screen name="Rooms" component={RoomsScreen} options={{ title: t('nav.rooms') }} />
      <Tab.Screen
        name="Social"
        component={SocialScreen}
        options={{ title: t('nav.social'), tabBarBadge: unreadMessages + pendingRequests > 0 ? unreadMessages + pendingRequests : undefined }}
      />
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{ title: t('nav.more'), tabBarBadge: unreadNotifications > 0 ? unreadNotifications : undefined }}
      />
    </Tab.Navigator>
  );
}

function AppStack() {
  const { t, c } = usePrefs();
  const opts = {
    headerStyle: { backgroundColor: c.card },
    headerTintColor: c.text,
    headerTitleStyle: { fontSize: 17 },
    contentStyle: { backgroundColor: c.bg },
    animation: 'slide_from_right',
  };

  // Bildirime dokununca ilgili ekrana git
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      try {
        const data = (resp.notification.request.content.data) || {};
        if (data.type === 'friend_request') navigate('Main', { screen: 'Social', params: { tab: 'requests' } });
        else if (data.type === 'message') navigate('Main', { screen: 'Social', params: { tab: 'chats' } });
        else if (data.type === 'room_invite' && data.room_id) navigate('RoomDetail', { roomId: data.room_id });
        else navigate('Notifications');
      } catch (e) { /* ignore */ }
    });
    return () => sub.remove();
  }, []);

  return (
    <Stack.Navigator screenOptions={opts}>
      <Stack.Screen name="Main" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen name="NoteEditor" component={NoteEditorScreen} options={{ title: t('nav.notes') }} />
      <Stack.Screen name="RoomDetail" component={RoomDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: false }} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: t('profile.title') }} />
      <Stack.Screen name="Files" component={FilesScreen} options={{ title: t('nav.files') }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: t('nav.notifications') }} />
      <Stack.Screen name="Achievements" component={AchievementsScreen} options={{ title: t('nav.achievements') }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: t('set.profile') }} />
      <Stack.Screen name="Appearance" component={AppearanceScreen} options={{ title: t('set.appearance') }} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: t('set.notifications') }} />
      <Stack.Screen name="Privacy" component={PrivacyScreen} options={{ title: t('set.privacy') }} />
      <Stack.Screen name="Security" component={SecurityScreen} options={{ title: t('set.security') }} />
      <Stack.Screen name="Data" component={DataScreen} options={{ title: t('set.data') }} />
      <Stack.Screen name="ServerSettings" component={ServerSettingsScreen} options={{ title: t('server.title') }} />
      <Stack.Screen name="About" component={AboutScreen} options={{ title: t('about.title') }} />
    </Stack.Navigator>
  );
}

function AuthStack() {
  const { t, c } = usePrefs();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.bg },
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ServerSettings" component={ServerSettingsScreen} options={{ headerShown: true, title: t('server.title') }} />
    </Stack.Navigator>
  );
}

export default function Navigation() {
  const { c, scheme } = usePrefs();
  const { user } = useAuth();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.bg, card: c.card, text: c.text, border: c.border, primary: c.primary },
  };
  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      {user ? (
        <RealtimeProvider>
          <AppStack />
        </RealtimeProvider>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}
