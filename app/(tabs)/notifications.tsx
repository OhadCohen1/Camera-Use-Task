import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import {
    Alert,
    Button,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

// Set the default notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Function to send a push notification to the device
async function sendPushNotification(expoPushToken: string) {
  const message = {
    to: expoPushToken,
    sound: "default",
    title: "הודעת בדיקה",
    body: "זו הודעה מוטלית חדשה!",
    data: { someData: "goes here" },
  };

  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(message),
  });
}

function handleRegistrationError(errorMessage: string) {
  Alert.alert("שגיאה", errorMessage);
  throw new Error(errorMessage);
}

async function registerForPushNotificationsAsync() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    handleRegistrationError("לא קיבלנו הרשאה לשליחת הודעות דחופות!");
    return;
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;
  if (!projectId) {
    handleRegistrationError("Project ID לא נמצא");
  }

  try {
    const pushTokenString = (
      await Notifications.getExpoPushTokenAsync({
        projectId,
      })
    ).data;
    return pushTokenString;
  } catch (e: unknown) {
    handleRegistrationError(`${e}`);
  }
}

export default function NotificationsScreen() {
  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [notification, setNotification] = useState<
    Notifications.Notification | undefined
  >(undefined);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    registerForPushNotificationsAsync()
      .then((token) => {
        if (token) {
          setExpoPushToken(token);
        }
      })
      .catch((error: any) => {
        console.error("Error registering for push notifications:", error);
        setExpoPushToken(`שגיאה: ${error.message}`);
      })
      .finally(() => setIsLoading(false));

    const notificationListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        setNotification(notification);
      },
    );

    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("Notification response:", response);
      });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, []);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>הודעות דחופות</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Token שלך:</Text>
        {isLoading ? (
          <Text style={styles.loadingText}>טוען...</Text>
        ) : expoPushToken ? (
          <>
            <Text style={styles.tokenText}>{expoPushToken}</Text>
            <Text style={styles.description}>
              העתק את ה-token הזה וזקף אותו לשליחת הודעות דחופות דרך ממשק Expo
              Push Service
            </Text>
          </>
        ) : (
          <Text style={styles.errorText}>לא הצלחנו לקבל token</Text>
        )}
      </View>

      <View style={styles.card}>
        <Button
          title="שלח הודעה דחופה"
          onPress={async () => {
            if (expoPushToken && !expoPushToken.startsWith("שגיאה")) {
              try {
                await sendPushNotification(expoPushToken);
                Alert.alert("הצלחה", "הודעה דחופה נשלחה!");
              } catch (error) {
                Alert.alert("שגיאה", "לא הצלחנו לשלוח הודעה");
              }
            } else {
              Alert.alert("שגיאה", "אין token זמין לשליחת הודעה");
            }
          }}
          disabled={
            isLoading || !expoPushToken || expoPushToken.startsWith("שגיאה")
          }
        />
      </View>

      {notification && (
        <View style={styles.notificationCard}>
          <Text style={styles.sectionTitle}>הודעה שהתקבלה:</Text>
          {notification.request.content.title && (
            <View style={styles.notificationItem}>
              <Text style={styles.notificationLabel}>כותרת:</Text>
              <Text style={styles.notificationValue}>
                {notification.request.content.title}
              </Text>
            </View>
          )}
          {notification.request.content.body && (
            <View style={styles.notificationItem}>
              <Text style={styles.notificationLabel}>תוכן:</Text>
              <Text style={styles.notificationValue}>
                {notification.request.content.body}
              </Text>
            </View>
          )}
          {notification.request.content.data && (
            <View style={styles.notificationItem}>
              <Text style={styles.notificationLabel}>נתונים:</Text>
              <Text style={styles.notificationValue}>
                {JSON.stringify(notification.request.content.data)}
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 16,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#111",
  },
  card: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  tokenText: {
    fontSize: 12,
    color: "#666",
    fontFamily: "monospace",
    backgroundColor: "#e0e0e0",
    padding: 8,
    borderRadius: 4,
  },
  loadingText: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
  },
  errorText: {
    fontSize: 14,
    color: "#d32f2f",
  },
  description: {
    fontSize: 13,
    color: "#666",
    lineHeight: 18,
  },
  notificationCard: {
    backgroundColor: "#e8f5e9",
    borderRadius: 8,
    padding: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#4caf50",
  },
  notificationItem: {
    gap: 4,
  },
  notificationLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2e7d32",
  },
  notificationValue: {
    fontSize: 13,
    color: "#1b5e20",
    lineHeight: 18,
  },
});
