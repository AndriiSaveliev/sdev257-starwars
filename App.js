// Module 07 Assignment 1: Star Wars Details Page
// On the Planets screen, swipe an item LEFT to open the Planet Details page.
// The details page shows most of the data from the API for that planet.
// (Swipe right or tap still shows the modal dialog.)
//
// Module 07 Assignment: Star Wars Search
// The search box on top of each screen now filters the list.
// The list shows only items whose name (or details) contains the search text.
// Filtering happens while the user types; the Clear button shows all items again.
//
// Module 06 Assignment 1: Star Wars Going Offline
// The app checks the network with NetInfo. If there is no internet,
// a red banner is shown on every screen with a clear message, and the
// screen explains why the data cannot load. When the internet comes back,
// the data loads again automatically.
//
// Module 05 Assignment 3: Star Wars Image
// Each screen has a space themed image on top. The image is lazy loaded:
// a placeholder with a spinner is shown until the image is downloaded
// (see LazyImage below). Images: NASA, public domain, from nasa.gov.
// Earlier features: animation (FadeInItem), ScrollView, Swipeable items, search box.
// Three screens: Planets, Films, Spaceships.
// Each screen fetches a list from the Star Wars API (SWAPI).
// The list is inside a ScrollView, so the user can scroll down.
// Each item is Swipeable: swipe it to see a modal dialog with the item text.
// Each screen also has a search box on top (from Module 04).
// iOS uses bottom tab navigation, Android uses drawer navigation.

import "react-native-gesture-handler";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  PanResponder,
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
import NetInfo from "@react-native-community/netinfo";

// ---------- Network ----------

// Shares the network status with all screens.
// true = online, false = offline, null = not known yet
const NetworkContext = createContext(null);

// Hook: listens to NetInfo and returns true, false or null
function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(null);

  useEffect(() => {
    // Called every time the network changes (Wi-Fi off, airplane mode, etc.)
    const unsubscribe = NetInfo.addEventListener((state) => {
      // Online only if connected AND the internet is reachable
      const online =
        state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(online);
    });
    return unsubscribe; // stop listening when the app closes
  }, []);

  return isOnline;
}

// Red banner on top of the screen when there is no internet
function OfflineBanner() {
  const isOnline = useContext(NetworkContext);
  if (isOnline !== false) {
    return null; // show nothing when online
  }
  return (
    <View style={styles.offlineBanner}>
      <Ionicons name="cloud-offline-outline" size={18} color="#fff" />
      <Text style={styles.offlineBannerText}>
        No internet connection. Check your Wi-Fi or mobile data.
      </Text>
    </View>
  );
}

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

// Custom hook: loads a list and keeps loading and error state.
// It does not try to load when the device is offline,
// and it loads again when the internet comes back.
function useSwapiList(resource, isOnline) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOnline === null) {
      return; // wait until we know the network status
    }
    if (isOnline === false) {
      setLoading(false); // offline: do not fetch
      return;
    }
    if (data.length > 0) {
      return; // data is already loaded
    }
    // Online: load the data
    setLoading(true);
    setError(null);
    fetchResource(resource)
      .then((results) => setData(results))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [resource, isOnline]); // run again when the network status changes

  return { data, loading, error };
}

// ---------- Reusable modal dialog ----------

// Shows a title and a text in the middle of the screen with a Close button
function InfoModal({ visible, title, text, details, onClose }) {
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
          {/* Extra text under the name (only for list items) */}
          {details ? <Text style={styles.modalDetails}>{details}</Text> : null}
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Search box ----------

// Controlled input for the search text.
// The parent screen keeps the text and uses it to filter the list.
function SearchBar({ placeholder, value, onChangeText }) {
  return (
    <View style={styles.searchRow}>
      <TextInput
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor="#888"
        value={value}
        onChangeText={onChangeText} // filter while typing
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
      />
      {/* Clear button: empty the search and show all items */}
      <Pressable style={styles.button} onPress={() => onChangeText("")}>
        <Text style={styles.buttonText}>Clear</Text>
      </Pressable>
    </View>
  );
}

// Returns only the items that match the search text.
// Search is not case sensitive and checks the name and the details.
function filterItems(items, query, titleKey, renderDetails) {
  const text = query.trim().toLowerCase();
  if (text === "") {
    return items; // empty search: show everything
  }
  return items.filter((item) => {
    const name = String(item[titleKey]).toLowerCase();
    const details = renderDetails(item).toLowerCase();
    return name.includes(text) || details.includes(text);
  });
}

// ---------- Images ----------

// One space themed image for each screen (NASA images, public domain, hosted by NASA)
const IMAGES = {
  // The Blue Marble, Earth from Apollo 17
  planets:
    "https://assets.science.nasa.gov/dynamicimage/assets/science/psd/solar/2023/09/i/IMG004849.jpg?w=800&h=800&fit=clip",
  // Spiral galaxy NGC 4414, Hubble
  films:
    "https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/1999/06/STScI-01EVTA0S66QRSS8S167BW38W99.tif/jcr:content/renditions/800x660.jpg",
  // Space Shuttle Columbia launch, STS-1
  starships:
    "https://www.nasa.gov/wp-content/uploads/2023/03/537129main_EC81-15508_full_full.jpg?w=800",
};

// Lazy loaded image.
// While the image downloads, the user sees a dark placeholder with a spinner.
// When the image is ready (onLoad), it fades in over the placeholder.
// If the image cannot load (onError), the placeholder shows a message.
function LazyImage({ uri, style }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current; // image starts hidden

  // Called when the image is downloaded
  const handleLoad = () => {
    setLoaded(true);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 500,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  return (
    <View style={[styles.imageBox, style]}>
      {/* Placeholder: visible until the image is loaded */}
      {!loaded && (
        <View style={styles.imagePlaceholder}>
          {failed ? (
            <Text style={styles.info}>Image not available</Text>
          ) : (
            <ActivityIndicator color="#FFE81F" />
          )}
        </View>
      )}
      {/* The real image, shown with a fade in */}
      <Animated.Image
        source={{ uri }}
        style={[styles.image, { opacity }]}
        resizeMode="cover"
        onLoad={handleLoad}
        onError={() => setFailed(true)}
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
  }, [index, opacity, translateY]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// ---------- Swipeable list item ----------

// One item in the list. The user can swipe it left or right.
// Swipe is made with PanResponder and Animated (built into React Native).
// If the item is swiped far enough, onSwipe is called with the item text,
// and the item springs back to its place.
// A tap on the item also shows the modal (helpful in the web preview).
const SWIPE_DISTANCE = 80; // how far (px) the user must swipe

function SwipeableItem({ item, title, details, onSwipe, onSwipeLeft }) {
  const translateX = useRef(new Animated.Value(0)).current; // item position

  // Keep the newest onSwipe and title for the PanResponder callbacks
  const onSwipeRef = useRef(onSwipe);
  onSwipeRef.current = onSwipe;
  const titleRef = useRef(title);
  titleRef.current = title;
  const detailsRef = useRef(details);
  detailsRef.current = details;
  const itemRef = useRef(item);
  itemRef.current = item;
  const onSwipeLeftRef = useRef(onSwipeLeft); // optional: swipe left action
  onSwipeLeftRef.current = onSwipeLeft;

  // Move the item back to its start position
  const springBack = () => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: false,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      // Start the swipe only for a horizontal move, so vertical scroll still works
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      // Move the item with the finger
      onPanResponderMove: (_, gesture) => {
        translateX.setValue(gesture.dx);
      },
      // Finger is up: check the distance
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -SWIPE_DISTANCE && onSwipeLeftRef.current) {
          // Swipe LEFT: open the details page (only where it is set)
          onSwipeLeftRef.current(itemRef.current);
        } else if (Math.abs(gesture.dx) > SWIPE_DISTANCE) {
          onSwipeRef.current(titleRef.current, detailsRef.current); // show the modal
        }
        springBack();
      },
      onPanResponderTerminate: springBack,
      onPanResponderTerminationRequest: () => false, // do not give the gesture to ScrollView
    })
  ).current;

  return (
    <View style={styles.swipeContainer}>
      {/* Gray area behind the item, visible while swiping */}
      <View style={styles.swipeAction}>
        <Text style={styles.swipeActionText}>Show</Text>
        <Text style={styles.swipeActionText}>Show</Text>
      </View>

      {/* The item that moves with the finger */}
      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...panResponder.panHandlers}
      >
        <Pressable style={styles.item} onPress={() => onSwipe(title, details)}>
          <Text style={styles.itemTitle}>{title}</Text>
          <Text style={styles.itemDetails}>{details}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ---------- Reusable list screen ----------

// Search box on top, then a spinner, an error, or the scrollable list.
// onItemSwipeLeft is optional: if set, swipe left calls it with the item.
function SwapiListScreen({ resource, titleKey, renderDetails, onItemSwipeLeft }) {
  const isOnline = useContext(NetworkContext); // network status
  const { data, loading, error } = useSwapiList(resource, isOnline);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [selectedDetails, setSelectedDetails] = useState("");
  const [query, setQuery] = useState(""); // search text

  // Items that match the search text
  const shownItems = filterItems(data, query, titleKey, renderDetails);

  // Called when an item is swiped: save the name and the details
  const showItem = (text, details) => {
    setSelectedText(text);
    setSelectedDetails(details);
    setModalVisible(true);
  };

  // Content under the search box
  let content;
  if (isOnline === false && data.length === 0) {
    // Offline and nothing loaded yet: explain the problem to the user
    content = (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={64} color="#FFE81F" />
        <Text style={styles.offlineTitle}>You are offline</Text>
        <Text style={styles.info}>
          The {resource} list needs an internet connection. Please connect to
          Wi-Fi or mobile data. The list will load again by itself.
        </Text>
      </View>
    );
  } else if (loading) {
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
        <Text style={styles.hint}>
          {query.trim() === ""
            ? onItemSwipeLeft
              ? "Swipe left to open details. Tap to see a summary."
              : "Swipe or tap an item to see it"
            : `Found ${shownItems.length} of ${data.length}`}
        </Text>
        {/* Message when nothing matches the search */}
        {shownItems.length === 0 && (
          <Text style={styles.noResults}>No results for "{query.trim()}"</Text>
        )}
        {shownItems.map((item, index) => (
          // Each item fades in and slides up (animation)
          <FadeInItem key={item.url} index={index}>
            <SwipeableItem
              item={item}
              title={item[titleKey]}
              details={renderDetails(item)}
              onSwipe={showItem}
              onSwipeLeft={onItemSwipeLeft}
            />
          </FadeInItem>
        ))}
      </ScrollView>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Red banner when there is no internet */}
      <OfflineBanner />
      {/* Lazy loaded image on top of every screen */}
      <LazyImage uri={IMAGES[resource]} />
      {/* Search box under the image */}
      <SearchBar
        placeholder={"Search " + resource + "..."}
        value={query}
        onChangeText={setQuery}
      />
      {content}

      {/* Modal that shows the swiped item */}
      <InfoModal
        visible={modalVisible}
        title="You swiped:"
        text={selectedText}
        details={selectedDetails}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

// ---------- Screens ----------

// Planets screen: data from SWAPI Planets.
// Swipe left on a planet to open its details page.
function PlanetsScreen({ navigation }) {
  return (
    <SwapiListScreen
      resource="planets"
      titleKey="name"
      renderDetails={(p) => `Climate: ${p.climate} | Population: ${p.population}`}
      onItemSwipeLeft={(planet) => navigation.navigate("PlanetDetails", { planet })}
    />
  );
}

// ---------- Planet details page ----------

// Makes API values easy to read: "unknown" stays as is,
// numbers get commas (200000 -> 200,000) and an optional unit.
function formatValue(value, unit = "") {
  if (value === undefined || value === null || value === "" || value === "unknown") {
    return "Unknown";
  }
  const number = Number(value);
  if (!isNaN(number)) {
    return number.toLocaleString("en-US") + (unit ? " " + unit : "");
  }
  // Text like "arid, temperate": first letter big
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// One row in a card: label on the left, value on the right
function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={20} color="#FFE81F" style={styles.detailIcon} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

// A card with a title and some rows
function DetailCard({ title, children }) {
  return (
    <View style={styles.detailCard}>
      <Text style={styles.detailCardTitle}>{title}</Text>
      {children}
    </View>
  );
}

// Details page for one planet. The planet object comes from the list
// through navigation params, so no second API call is needed.
function PlanetDetailsScreen({ route, navigation }) {
  const planet = route.params?.planet;

  // Safety check: page opened without a planet
  if (!planet) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>No planet selected.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.detailContent}>
      <LazyImage uri={IMAGES.planets} />

      {/* Big title with short summary */}
      <View style={styles.detailHeader}>
        <Text style={styles.detailTitle}>{planet.name}</Text>
        <Text style={styles.detailSubtitle}>
          {formatValue(planet.climate)} climate, {formatValue(planet.terrain)} terrain
        </Text>
      </View>

      {/* Groups of related data, so the page is easy to scan */}
      <DetailCard title="Physical">
        <DetailRow icon="resize-outline" label="Diameter" value={formatValue(planet.diameter, "km")} />
        <DetailRow icon="arrow-down-outline" label="Gravity" value={formatValue(planet.gravity)} />
        <DetailRow icon="water-outline" label="Surface water" value={formatValue(planet.surface_water, "%")} />
        <DetailRow icon="leaf-outline" label="Terrain" value={formatValue(planet.terrain)} />
      </DetailCard>

      <DetailCard title="Climate and Time">
        <DetailRow icon="partly-sunny-outline" label="Climate" value={formatValue(planet.climate)} />
        <DetailRow icon="sync-outline" label="Day length" value={formatValue(planet.rotation_period, "hours")} />
        <DetailRow icon="planet-outline" label="Year length" value={formatValue(planet.orbital_period, "days")} />
      </DetailCard>

      <DetailCard title="People and Movies">
        <DetailRow icon="people-outline" label="Population" value={formatValue(planet.population)} />
        <DetailRow icon="person-outline" label="Known residents" value={String(planet.residents?.length ?? 0)} />
        <DetailRow icon="film-outline" label="Appears in films" value={String(planet.films?.length ?? 0)} />
      </DetailCard>

      {/* Big, easy to tap back button (at least 44 points high) */}
      <Pressable style={[styles.button, styles.backButton]} onPress={() => navigation.navigate("Planets")}>
        <Text style={styles.buttonText}>Back to Planets</Text>
      </Pressable>
    </ScrollView>
  );
}

// Header options for the details page: planet name and a back arrow
function detailsOptions({ route, navigation }) {
  return {
    title: route.params?.planet?.name ?? "Planet",
    headerLeft: () => (
      <Pressable
        onPress={() => navigation.navigate("Planets")}
        style={styles.headerBack}
        hitSlop={10} // bigger touch area
      >
        <Ionicons name="arrow-back" size={24} color="#FFE81F" />
      </Pressable>
    ),
  };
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
      {/* Details page: hidden from the tab bar, opened by swipe left */}
      <Tab.Screen
        name="PlanetDetails"
        component={PlanetDetailsScreen}
        options={(props) => ({
          ...detailsOptions(props),
          tabBarButton: () => null, // no tab button for this page
          tabBarItemStyle: { display: "none" },
        })}
      />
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
      {/* Details page: hidden from the menu, opened by swipe left */}
      <Drawer.Screen
        name="PlanetDetails"
        component={PlanetDetailsScreen}
        options={(props) => ({
          ...detailsOptions(props),
          drawerItemStyle: { display: "none" }, // not shown in the menu
        })}
      />
    </Drawer.Navigator>
  );
}

// ---------- App ----------

export default function App() {
  const isOnline = useNetworkStatus(); // check the network for the whole app

  return (
    // Share the network status with all screens
    <NetworkContext.Provider value={isOnline}>
      {/* GestureHandlerRootView is needed by the drawer navigation */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <NavigationContainer>
          {/* Pick the navigator based on the platform */}
          {Platform.OS === "android" ? <DrawerNavigator /> : <TabNavigator />}
          <StatusBar style="light" />
        </NavigationContainer>
      </GestureHandlerRootView>
    </NetworkContext.Provider>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  // Whole screen: search box on top, content below
  screen: {
    flex: 1,
    backgroundColor: "#111",
  },
  // Box for the image on top of the screen
  imageBox: {
    width: "100%",
    height: 160,
    backgroundColor: "#000",
  },
  // Placeholder fills the box and centers the spinner
  imagePlaceholder: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1a1a1a",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  // ----- Details page -----
  detailContent: {
    paddingBottom: 30,
  },
  detailHeader: {
    padding: 20,
    alignItems: "center",
  },
  detailTitle: {
    color: "#FFE81F",
    fontSize: 32,
    fontWeight: "bold",
  },
  detailSubtitle: {
    color: "#ccc",
    fontSize: 15,
    marginTop: 6,
    textAlign: "center",
  },
  detailCard: {
    backgroundColor: "#1c1c1c",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
    padding: 16,
  },
  detailCardTitle: {
    color: "#FFE81F",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44, // comfortable row height
    borderBottomWidth: 1,
    borderBottomColor: "#2c2c2c",
  },
  detailIcon: {
    width: 30,
  },
  detailLabel: {
    color: "#aaa",
    fontSize: 15,
    flex: 1,
  },
  detailValue: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  backButton: {
    marginHorizontal: 16,
    alignItems: "center",
  },
  headerBack: {
    paddingHorizontal: 12,
  },
  // Red banner shown when offline
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#b00020",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  offlineBannerText: {
    color: "#fff",
    fontWeight: "bold",
    marginLeft: 8,
    flexShrink: 1,
  },
  offlineTitle: {
    color: "#FFE81F",
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 10,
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
  noResults: {
    color: "#ccc",
    fontSize: 16,
    textAlign: "center",
    marginTop: 30,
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
  // Wrapper for one swipeable item
  swipeContainer: {
    backgroundColor: "#333",
  },
  // Area behind the item while swiping ("Show" on both sides)
  swipeAction: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  swipeActionText: {
    color: "#FFE81F",
    fontWeight: "bold",
  },
  info: {
    color: "#ccc",
    marginTop: 10,
    textAlign: "center",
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
  modalDetails: {
    color: "#ccc",
    fontSize: 15,
    textAlign: "center",
    marginBottom: 15,
  },
  modalText: {
    color: "#FFE81F",
    fontSize: 22,
    fontWeight: "bold",
    marginVertical: 15,
    textAlign: "center",
  },
});
