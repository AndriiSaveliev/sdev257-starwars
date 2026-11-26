// Module 04 Assignment 2: Star Wars Search
// Three screens: Planets, Films, Spaceships.
// Each screen fetches a list from the Star Wars API (SWAPI) and shows it in a FlatList.
// Each screen has a search box on top. After the user submits the text,
// the text is shown in a modal dialog. (Real search comes in a later assignment.)
// iOS uses bottom tab navigation, Android uses drawer navigation.

import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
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

// ---------- Search box with modal ----------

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
      <Pressable style={styles.searchButton} onPress={handleSubmit}>
        <Text style={styles.searchButtonText}>Search</Text>
      </Pressable>

      {/* Modal dialog that shows the entered text */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={closeModal} // Android back button
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>You searched for:</Text>
            <Text style={styles.modalText}>{submitted}</Text>
            <Pressable style={styles.searchButton} onPress={closeModal}>
              <Text style={styles.searchButtonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------- Reusable list screen ----------

// Shows a loading spinner, an error, or the list of items.
// renderDetails returns the second line of text for each item.
function SwapiListScreen({ resource, titleKey, renderDetails }) {
  const { data, loading, error } = useSwapiList(resource);

  // Content under the search box: spinner, error, or the list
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
    content = (
      <FlatList
        style={styles.list}
        data={data}
        keyExtractor={(item) => item.url} // every SWAPI item has a unique url
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text style={styles.itemTitle}>{item[titleKey]}</Text>
            <Text style={styles.itemDetails}>{renderDetails(item)}</Text>
          </View>
        )}
      />
    );
  }

  return (
    <View style={styles.screen}>
      {/* Search box on top of every screen */}
      <SearchBar placeholder={"Search " + resource + "..."} />
      {content}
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
    <NavigationContainer>
      {/* Pick the navigator based on the platform */}
      {Platform.OS === "android" ? <DrawerNavigator /> : <TabNavigator />}
      <StatusBar style="light" />
    </NavigationContainer>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  // Whole screen: search box on top, content below
  screen: {
    flex: 1,
    backgroundColor: "#111",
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
    height: 40,
    backgroundColor: "#222",
    color: "#fff",
    borderRadius: 8,
    paddingHorizontal: 10,
    marginRight: 8,
  },
  searchButton: {
    backgroundColor: "#FFE81F",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  searchButtonText: {
    color: "#000",
    fontWeight: "bold",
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
  // Centered container for loading and error states
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#111",
    padding: 20,
  },
  // The list fills the screen
  list: {
    flex: 1,
    backgroundColor: "#111",
  },
  // One row in the list
  item: {
    padding: 15,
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
  info: {
    color: "#ccc",
    marginTop: 10,
  },
  error: {
    color: "#ff6b6b",
    fontSize: 16,
    textAlign: "center",
  },
});
