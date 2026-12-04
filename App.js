// Module 05 Assignment 2: Star Wars Animation
// Animation: list items fade in and slide up one after another
// when a screen loads (Animated API, see FadeInItem below).
// (Built on Module 05 Assignment 1: Star Wars Scroll)
// Three screens: Planets, Films, Spaceships.
// Each screen fetches a list from the Star Wars API (SWAPI).
// The list is inside a ScrollView, so the user can scroll down.
// Each item is Swipeable: swipe it to see a modal dialog with the item text.
// Each screen also has a search box on top (from Module 04).
// iOS uses bottom tab navigation, Android uses drawer navigation.

import "react-native-gesture-handler";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createDrawerNavigator } from "@react-navigation/drawer";
import { Ionicons } from "@expo/vector-icons";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Swipeable from "react-native-gesture-handler/Swipeable";

// ---------- API ----------

// Main SWAPI address and a mirror (used if the main one does not answer)
const API_URLS = ["https://swapi.dev/api/", "https://swapi.py4e.com/api/"];

// Fetch one resource (planets, starships or films).
// Tries the main API first, then the mirror.
async function fetchResource(resource) {
  for (const base of API_URLS) {
    try {
      const response = await fetch(base + resource + "/");
      if (!response.ok) {
        throw new Error("Bad response: " + response.status);
      }
      const json = await response.json();
      return json.results; // the list is inside "results"
    } catch (error) {
      console.log("Fetch failed for " + base + ":", error.message);
    }
  }
  throw new Error("Could not load data from the Star Wars API.");
}

// Custom hook: loads a list and keeps loading and error state
function useSwapiList(resource) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchResource(resource)
      .then((results) => setData(results))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [resource]);

  return { data, loading, error };
}

// ---------- Reusable modal dialog ----------

// Shows a title and a text in the middle of the screen with a Close button
function InfoModal({ visible, title, text, onClose }) {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose} // Android back button
    >
      <View style={styles.modalBackground}>
        <View style={styles.modalBox}>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalText}>{text}</Text>
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Search box (from Module 04) ----------

// Input box for a search term. When the user submits,
// a modal dialog shows the entered text.
function SearchBar({ placeholder }) {
  const [text, setText] = useState(""); // text in the input
  const [submitted, setSubmitted] = useState(""); // text shown in the modal
  const [modalVisible, setModalVisible] = useState(false);

  // Called when the user presses Enter or the Search button
  const handleSubmit = () => {
    if (text.trim() === "") {
      return; // do nothing for empty text
    }
    setSubmitted(text.trim());
    setModalVisible(true);
  };

  // Close the modal and clear the input
  const closeModal = () => {
    setModalVisible(false);
    setText("");
  };

  return (
    <View style={styles.searchRow}>
      <TextInput
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor="#888"
        value={text}
        onChangeText={setText}
        onSubmitEditing={handleSubmit} // Enter key on keyboard
        returnKeyType="search"
      />
      <Pressable style={styles.button} onPress={handleSubmit}>
        <Text style={styles.buttonText}>Search</Text>
      </Pressable>

      <InfoModal
        visible={modalVisible}
        title="You searched for:"
        text={submitted}
        onClose={closeModal}
      />
    </View>
  );
}

// ---------- Animation ----------

// Wrapper that animates its children when they first appear:
// opacity goes from 0 to 1 and the item slides up 20 pixels.
// "index" adds a small delay, so items appear one after another.
function FadeInItem({ index, children }) {
  const opacity = useRef(new Animated.Value(0)).current; // start invisible
  const translateY = useRef(new Animated.Value(20)).current; // start 20px lower

  useEffect(() => {
    const delay = index * 80; // 80 ms between items
    // Run both animations at the same time
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay,
        useNativeDriver: Platform.OS !== "web", // native driver on phones
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 400,
        delay,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// ---------- Swipeable list item ----------

// One item in the list. The user can swipe it left or right.
// When the swipe is open, onSwipe is called with the item text.
function SwipeableItem({ title, details, onSwipe }) {
  const swipeRef = useRef(null); // used to close the swipe after the action

  // Gray area that appears behind the item while swiping
  const renderAction = (label) => (
    <View style={styles.swipeAction}>
      <Text style={styles.swipeActionText}>{label}</Text>
    </View>
  );

  return (
    <Swipeable
      ref={swipeRef}
      renderLeftActions={() => renderAction("Show")}
      renderRightActions={() => renderAction("Show")}
      onSwipeableOpen={() => {
        onSwipe(title); // show the modal with the item text
        swipeRef.current?.close(); // move the item back
      }}
    >
      <View style={styles.item}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.itemDetails}>{details}</Text>
      </View>
    </Swipeable>
  );
}

// ---------- Reusable list screen ----------

// Search box on top, then a spinner, an error, or the scrollable list.
function SwapiListScreen({ resource, titleKey, renderDetails }) {
  const { data, loading, error } = useSwapiList(resource);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedText, setSelectedText] = useState("");

  // Called when an item is swiped
  const showItem = (text) => {
    setSelectedText(text);
    setModalVisible(true);
  };

  // Content under the search box
  let content;
  if (loading) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FFE81F" />
        <Text style={styles.info}>Loading {resource}...</Text>
      </View>
    );
  } else if (error) {
    content = (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  } else {
    // ScrollView lets the user scroll when the list is longer than the screen
    content = (
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        <Text style={styles.hint}>Swipe an item left or right to see it</Text>
        {data.map((item, index) => (
          // Each item fades in and slides up (animation)
          <FadeInItem key={item.url} index={index}>
            <SwipeableItem
              title={item[titleKey]}
              details={renderDetails(item)}
              onSwipe={showItem}
            />
          </FadeInItem>
        ))}
      </ScrollView>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Search box on top of every screen */}
      <SearchBar placeholder={"Search " + resource + "..."} />
      {content}

      {/* Modal that shows the swiped item */}
      <InfoModal
        visible={modalVisible}
        title="You swiped:"
        text={selectedText}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

// ---------- Screens ----------

// Planets screen: data from SWAPI Planets
function PlanetsScreen() {
  return (
    <SwapiListScreen
      resource="planets"
      titleKey="name"
      renderDetails={(p) => `Climate: ${p.climate} | Population: ${p.population}`}
    />
  );
}

// Films screen: data from SWAPI Films
function FilmsScreen() {
  return (
    <SwapiListScreen
      resource="films"
      titleKey="title"
      renderDetails={(f) =>
        `Episode ${f.episode_id} | Director: ${f.director} | Released: ${f.release_date}`
      }
    />
  );
}

// Spaceships screen: data from SWAPI Starships
function SpaceshipsScreen() {
  return (
    <SwapiListScreen
      resource="starships"
      titleKey="name"
      renderDetails={(s) => `Model: ${s.model} | Class: ${s.starship_class}`}
    />
  );
}

// ---------- Navigation ----------

// Icon name for each screen, used by both navigators
const icons = {
  Planets: "planet-outline",
  Films: "film-outline",
  Spaceships: "rocket-outline",
};

const Tab = createBottomTabNavigator();
const Drawer = createDrawerNavigator();

// Bottom tab navigation (used on iOS)
function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={icons[route.name]} size={size} color={color} />
        ),
        tabBarActiveTintColor: "#FFE81F", // Star Wars yellow
        tabBarInactiveTintColor: "gray",
        tabBarStyle: { backgroundColor: "#000" },
        headerStyle: { backgroundColor: "#000" },
        headerTintColor: "#FFE81F",
      })}
    >
      <Tab.Screen name="Planets" component={PlanetsScreen} />
      <Tab.Screen name="Films" component={FilmsScreen} />
      <Tab.Screen name="Spaceships" component={SpaceshipsScreen} />
    </Tab.Navigator>
  );
}

// Drawer navigation (used on Android)
function DrawerNavigator() {
  return (
    <Drawer.Navigator
      screenOptions={({ route }) => ({
        drawerIcon: ({ color, size }) => (
          <Ionicons name={icons[route.name]} size={size} color={color} />
        ),
        drawerActiveTintColor: "#FFE81F",
        drawerInactiveTintColor: "gray",
        drawerStyle: { backgroundColor: "#000" },
        headerStyle: { backgroundColor: "#000" },
        headerTintColor: "#FFE81F",
      })}
    >
      <Drawer.Screen name="Planets" component={PlanetsScreen} />
      <Drawer.Screen name="Films" component={FilmsScreen} />
      <Drawer.Screen name="Spaceships" component={SpaceshipsScreen} />
    </Drawer.Navigator>
  );
}

// ---------- App ----------

export default function App() {
  return (
    // GestureHandlerRootView is needed for Swipeable to work
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        {/* Pick the navigator based on the platform */}
        {Platform.OS === "android" ? <DrawerNavigator /> : <TabNavigator />}
        <StatusBar style="light" />
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  // Whole screen: search box on top, content below
  screen: {
    flex: 1,
    backgroundColor: "#111",
  },
  // Centered container for loading and error states
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  // Row with the input and the Search button
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    backgroundColor: "#000",
  },
  searchInput: {
    flex: 1, // input takes all free space
    height: 44,
    backgroundColor: "#222",
    color: "#fff",
    borderRadius: 8,
    paddingHorizontal: 10,
    marginRight: 8,
  },
  // Yellow button (Search and Close)
  button: {
    backgroundColor: "#FFE81F",
    minHeight: 44, // easy to tap
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  buttonText: {
    color: "#000",
    fontWeight: "bold",
  },
  // The scrollable list
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20,
  },
  hint: {
    color: "#888",
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 6,
  },
  // One row in the list
  item: {
    padding: 15,
    backgroundColor: "#111", // needed so the swipe action is hidden behind
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  itemTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFE81F",
  },
  itemDetails: {
    fontSize: 14,
    color: "#ccc",
    marginTop: 4,
  },
  // Area behind the item while swiping
  swipeAction: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#333",
  },
  swipeActionText: {
    color: "#FFE81F",
    fontWeight: "bold",
  },
  info: {
    color: "#ccc",
    marginTop: 10,
  },
  error: {
    color: "#ff6b6b",
    fontSize: 16,
    textAlign: "center",
  },
  // Dark see-through background behind the modal box
  modalBackground: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  modalBox: {
    width: "80%",
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FFE81F",
  },
  modalTitle: {
    color: "#ccc",
    fontSize: 16,
  },
  modalText: {
    color: "#FFE81F",
    fontSize: 22,
    fontWeight: "bold",
    marginVertical: 15,
    textAlign: "center",
  },
});
