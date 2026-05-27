import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { auth, db } from '../../services/firebase';
import { doc, getDoc, updateDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { signOut } from 'firebase/auth';
import Toast from 'react-native-toast-message';
import * as ImagePicker from 'expo-image-picker';
import razorpayService from '../../services/razorpay.service';
import { PINCODES } from '../../data/pincodes';

const { width } = Dimensions.get('window');

export default function ServicesProfileScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>({
    name: 'User Name',
    email: 'user@gmail.com',
    phone: '+91 00000 00000',
    verified: true
  });
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [updating, setUpdating] = useState(false);
  const [hasBusiness, setHasBusiness] = useState(false);
  const [userBusinesses, setUserBusinesses] = useState<any[]>([]);
  const [showBusinessDropdown, setShowBusinessDropdown] = useState(false);

  // Ad posting state
  const [adModalVisible, setAdModalVisible] = useState(false);
  const [adFormModalVisible, setAdFormModalVisible] = useState(false);
  const [adImage, setAdImage] = useState<string | null>(null);
  const [adPincodes, setAdPincodes] = useState<string[]>([]);
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [pincodeSuggestions, setPincodeSuggestions] = useState<any[]>([]);
  const [adTitle, setAdTitle] = useState('');
  const [adDescription, setAdDescription] = useState('');
  const [adLoading, setAdLoading] = useState(false);

  useEffect(() => {
    if (!pincodeQuery) {
      setPincodeSuggestions([]);
      return;
    }
    const queryLower = pincodeQuery.toLowerCase();
    const filtered = PINCODES.filter(item => 
      item.pincode.startsWith(queryLower) || 
      item.city.toLowerCase().includes(queryLower) ||
      item.area.toLowerCase().includes(queryLower)
    ).slice(0, 5);
    setPincodeSuggestions(filtered);
  }, [pincodeQuery]);

  useEffect(() => {
    fetchProfile();
    
    const userId = auth.currentUser?.uid;
    let unsubscribeBusinesses: any;
    
    if (userId) {
      const businessesQuery = query(
        collection(db, 'vendors'),
        where('userId', '==', userId)
      );

      unsubscribeBusinesses = onSnapshot(businessesQuery, (snapshot: any) => {
        const businesses = snapshot.docs.map((doc: any) => ({
          id: doc.id,
          ...doc.data()
        }));
        setUserBusinesses(businesses);
        setHasBusiness(businesses.length > 0);
      });
    }

    return () => {
      if (unsubscribeBusinesses) unsubscribeBusinesses();
    };
  }, []);

  function handleBusinessSelect(business: any) {
    setShowBusinessDropdown(false);
    navigation.navigate('VendorDashboard', { businessId: business.id });
  }

  function handleMyBusinessPress() {
    if (userBusinesses.length > 1) {
      setShowBusinessDropdown(true);
    } else if (userBusinesses.length === 1) {
      navigation.navigate('VendorDashboard', { businessId: userBusinesses[0].id });
    } else {
      navigation.navigate('VendorRegistration');
    }
  }

  const fetchProfile = async () => {
    try {
      const userId = auth.currentUser?.uid;
      if (!userId) return;

      const docSnap = await getDoc(doc(db, 'users', userId));
      if (docSnap.exists()) {
        const data = docSnap.data();
        const profileData = {
          name: data.name || 'User Name',
          email: data.email || auth.currentUser?.email || 'user@gmail.com',
          phone: data.phoneNumber || '+91 00000 00000',
          verified: data.isVerified !== undefined ? data.isVerified : true,
        };
        setProfile(profileData);
        setEditName(profileData.name);
        setEditPhone(profileData.phone);
      }

      // Check if they already have an active vendor document
      const vendorSnap = await getDoc(doc(db, 'vendors', userId));
      if (vendorSnap.exists()) {
        setHasBusiness(true);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName || !editPhone) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Please fill in all fields' });
      return;
    }

    setUpdating(true);
    try {
      const userId = auth.currentUser?.uid;
      if (!userId) return;

      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        name: editName,
        phoneNumber: editPhone
      });

      setProfile({ ...profile, name: editName, phone: editPhone });
      setEditModalVisible(false);
      Toast.show({ type: 'success', text1: 'Success', text2: 'Profile updated successfully' });
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Error', text2: error.message || 'Failed to update profile' });
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const handleAddPostPayment = async () => {
    try {
      Toast.show({ type: 'info', text1: 'Creating Payment Link', text2: 'Please wait...' });
      
      // createPaymentLink now returns the URL string directly (no backend required)
      const paymentUrl = await razorpayService.createPaymentLink(99, 'Pincode Targeted Ad');
      
      // Save payment record to Firestore
      const userId = auth.currentUser?.uid;
      if (userId) {
        await addDoc(collection(db, 'payments'), {
          userId,
          amount: 99,
          currency: 'INR',
          description: 'Pincode Targeted Ad',
          paymentLinkUrl: paymentUrl,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      
      // Open payment link in browser
      const supported = await Linking.canOpenURL(paymentUrl);
      if (supported) {
        await Linking.openURL(paymentUrl);
        Toast.show({ 
          type: 'info', 
          text1: 'Payment Initiated', 
          text2: 'Complete payment in browser. After payment, click "I have completed payment" to proceed.' 
        });
      } else {
        throw new Error('Cannot open browser for payment');
      }
    } catch (error: any) {
      console.error('Payment error:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      
      let errorMessage = 'Failed to create payment';
      const message = typeof error?.message === 'string' ? error.message : String(error);
      const isBackendOffline = message.includes('Backend server is not running') || message.includes('Network request failed') || message.includes('Failed to fetch');
      
      if (isBackendOffline) {
        errorMessage = 'Payment server is currently offline.';
      } else if (message) {
        errorMessage = message;
      }
      
      if (!isBackendOffline) {
        Toast.show({ type: 'error', text1: 'Payment Error', text2: errorMessage });
      }
      
      // Fall back to simulated payment
      Alert.alert(
        isBackendOffline ? 'Payment Server Offline' : 'Payment Error',
        isBackendOffline 
          ? 'The payment backend is offline. Would you like to use simulated payment (Free) for testing?'
          : `${errorMessage}\n\nUse simulated payment instead for testing?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Use Simulated',
            onPress: () => {
              setAdModalVisible(false);
              setAdFormModalVisible(true);
              Toast.show({ type: 'success', text1: 'Simulated Payment', text2: 'Ad form opened' });
            }
          }
        ]
      );
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled) {
        setAdImage(result.assets[0].uri);
      }
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to pick image' });
    }
  };

  const handleSubmitAd = async () => {
    if (!adImage || adPincodes.length === 0 || !adTitle || !adDescription) {
      Toast.show({ type: 'error', text1: 'Missing Fields', text2: 'Please fill all fields and add at least one targeted pincode' });
      return;
    }

    setAdLoading(true);
    try {
      const userId = auth.currentUser?.uid;
      if (!userId) return;

      await addDoc(collection(db, 'pincode_ads'), {
        imageUrl: adImage,
        pincode: adPincodes[0], // First pincode (string) for backward compatibility
        pincodes: adPincodes,  // Multiple pincodes (string array)
        title: adTitle,
        description: adDescription,
        userId,
        status: 'active',
        createdAt: serverTimestamp(),
      });

      Toast.show({ type: 'success', text1: 'Success', text2: 'Ad posted successfully' });
      setAdFormModalVisible(false);
      setAdImage(null);
      setAdPincodes([]);
      setPincodeQuery('');
      setAdTitle('');
      setAdDescription('');
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Error', text2: error.message || 'Failed to post ad' });
    } finally {
      setAdLoading(false);
    }
  };

  const menuItems = [
    { id: 'business', label: 'My Business', sub: 'Register or manage your business', icon: 'business-outline', color: '#8eabeb' },
    { id: 'addBusiness', label: 'Add New Business', sub: 'Register a new business', icon: 'add-circle-outline', color: '#8eabeb' },
    { id: 'reviews', label: 'Reviews & Ratings', sub: 'See your feedback from vendors', icon: 'star-outline', color: '#8eabeb' },
    { id: 'help', label: 'Help & Support', sub: 'Get assistance for services', icon: 'help-circle-outline', color: '#8eabeb', route: 'HelpSupport' },
    { id: 'privacy', label: 'Privacy Policy', sub: 'Read our privacy policy', icon: 'shield-checkmark-outline', color: '#8eabeb', route: 'PrivacyPolicy' },
    { id: 'terms', label: 'Terms & Conditions', sub: 'Read our terms of service', icon: 'document-text-outline', color: '#8eabeb', route: 'TermsConditions' },
  ];

  const getPlanStatus = () => {
    if (userBusinesses.length === 0) return 'Get';
    
    // Check if any business has an active plan
    const activeBusinessPlan = userBusinesses.find(b => {
      if (!b.planId) return false;
      if (b.planExpiry) {
        return new Date(b.planExpiry) > new Date();
      }
      return true;
    });

    if (activeBusinessPlan) {
      return activeBusinessPlan.planId === 'big' ? 'Premium' : 'Smart';
    }

    const expiredBusinessPlan = userBusinesses.find(b => b.planId);
    if (expiredBusinessPlan) return 'Expired';

    return 'Get';
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#8eabeb" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        
        {/* Top App Bar */}
        <View style={styles.appBar}>
          <Text style={styles.logoText}>Meesent Services</Text>
          <View style={styles.appBarIcons}>
            <TouchableOpacity style={styles.iconContainer}>
              <Ionicons name="notifications-outline" size={26} color="#333" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconContainer}>
              <Ionicons name="cart-outline" size={26} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}>
          
          {/* Profile Card */}
          <LinearGradient
            colors={['#dfe9ff', '#eef3ff', '#ffffff']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileCard}
          >
            <View style={styles.profileHeader}>
              <View style={styles.avatarContainer}>
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={40} color="white" />
                </View>
                <TouchableOpacity style={styles.editIconBadge}>
                  <Ionicons name="pencil" size={14} color="#2563EB" />
                </TouchableOpacity>
              </View>
              
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{profile.name}</Text>
                <Text style={styles.profileSubText}>{profile.email}</Text>
                <Text style={styles.profileSubText}>{profile.phone}</Text>
              </View>

              <TouchableOpacity 
                onPress={() => setEditModalVisible(true)}
                style={styles.editBtn}
              >
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* Quick Stats Row - Specialized for Services */}
          <View style={styles.statsRow}>
            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => setAdModalVisible(true)}
            >
              <View style={[styles.statIconWrapper, { backgroundColor: '#8eabeb15' }]}>
                <Ionicons name="megaphone" size={20} color="#8eabeb" />
              </View>
              <Text style={styles.statValue}>Place</Text>
              <Text style={styles.statLabel}>Your Ad</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => handleMyBusinessPress()}
            >
              <View style={[styles.statIconWrapper, { backgroundColor: '#f59e0b15' }]}>
                <Ionicons name="business" size={20} color="#f59e0b" />
              </View>
              <Text style={styles.statValue}>{hasBusiness ? 'Active' : 'Add'}</Text>
              <Text style={styles.statLabel}>My Business</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => {
                if (hasBusiness) {
                  navigation.navigate('SelectPlan', { 
                    vendorId: userBusinesses[0]?.id, 
                    isUpgrade: true 
                  });
                } else {
                  navigation.navigate('SelectPlan');
                }
              }}
            >
              <View style={[styles.statIconWrapper, { backgroundColor: '#bc36ad15' }]}>
                <Ionicons name="rocket" size={20} color="#bc36ad" />
              </View>
              <Text style={styles.statValue}>{getPlanStatus()}</Text>
              <Text style={styles.statLabel}>Upgrade Plan</Text>
            </TouchableOpacity>
          </View>

          {/* Menu Items List */}
          <View style={styles.menuContainer}>
            {/* My Business */}
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => handleMyBusinessPress()}
            >
              <View style={[styles.menuIconWrapper, { backgroundColor: '#8eabeb10' }]}>
                <Ionicons name="business-outline" size={22} color="#8eabeb" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={styles.menuLabel}>My Business</Text>
                <Text style={styles.menuSub}>Register or manage your business</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>

            {/* My Leads */}
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => {}}
            >
              <View style={[styles.menuIconWrapper, { backgroundColor: '#f59e0b10' }]}>
                <Ionicons name="people-outline" size={22} color="#f59e0b" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={styles.menuLabel}>My Leads</Text>
                <Text style={styles.menuSub}>View and manage your business leads</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>

            {/* Verification Badge - Only show if user has business but NOT verified */}
            {hasBusiness && !userBusinesses.some((b: any) => b.isVerified === true) && (
              <TouchableOpacity 
                style={[styles.menuItem, { backgroundColor: '#fef3c710' }]}
                onPress={() => navigation.navigate('SelectPlan')}
              >
                <View style={[styles.menuIconWrapper, { backgroundColor: '#10b98110' }]}>
                  <Ionicons name="shield-checkmark-outline" size={22} color="#10b981" />
                </View>
                <View style={styles.menuTextContainer}>
                  <Text style={styles.menuLabel}>Get Verification Badge</Text>
                  <Text style={styles.menuSub}>Verify your business for more trust</Text>
                </View>
                <View style={{ backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                  <Text style={{ fontSize: 9, fontWeight: '900', color: '#92400e' }}>NEW</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Verified Badge Display - Show if user HAS verification */}
            {hasBusiness && userBusinesses.some((b: any) => b.isVerified === true) && (
              <View style={[styles.menuItem, { backgroundColor: '#dcfce710' }]}>
                <View style={[styles.menuIconWrapper, { backgroundColor: '#10b98115' }]}>
                  <Ionicons name="shield-checkmark" size={22} color="#10b981" />
                </View>
                <View style={styles.menuTextContainer}>
                  <Text style={styles.menuLabel}>Verification Badge</Text>
                  <Text style={[styles.menuSub, { color: '#10b981' }]}>✓ Your business is verified</Text>
                </View>
                <View style={{ backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                  <Text style={{ fontSize: 9, fontWeight: '900', color: '#166534' }}>VERIFIED</Text>
                </View>
              </View>
            )}

            {/* Add New Business */}
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => navigation.navigate('VendorRegistration')}
            >
              <View style={[styles.menuIconWrapper, { backgroundColor: '#8eabeb10' }]}>
                <Ionicons name="add-circle-outline" size={22} color="#8eabeb" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={styles.menuLabel}>Add New Business</Text>
                <Text style={styles.menuSub}>Register a new business</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>

            {/* Boost Your Business */}
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => navigation.navigate('SelectPlan')}
            >
              <View style={[styles.menuIconWrapper, { backgroundColor: '#8eabeb10' }]}>
                <Ionicons name="rocket-outline" size={22} color="#8eabeb" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={styles.menuLabel}>Boost Your Business</Text>
                <Text style={styles.menuSub}>Upgrade with a subscription plan</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>

            {/* Place Your Special Ad */}
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => setAdModalVisible(true)}
            >
              <View style={[styles.menuIconWrapper, { backgroundColor: '#8eabeb10' }]}>
                <Ionicons name="megaphone-outline" size={22} color="#8eabeb" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={styles.menuLabel}>Place Your Special Ad</Text>
                <Text style={styles.menuSub}>Promote your services to reach more</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>

            {menuItems.filter(item => !['business', 'addBusiness'].includes(item.id)).map((item) => (
              <TouchableOpacity 
                key={item.id} 
                style={styles.menuItem}
                onPress={() => {
                  if (item.route) {
                    navigation.navigate(item.route);
                  }
                }}
              >
                <View style={[styles.menuIconWrapper, { backgroundColor: item.color + '10' }]}>
                  <Ionicons name={item.icon as any} size={22} color={item.color} />
                </View>
                <View style={styles.menuTextContainer}>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <Text style={styles.menuSub}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </TouchableOpacity>
            ))}

            <TouchableOpacity onPress={handleLogout} style={[styles.menuItem, styles.logoutItem]}>
              <View style={styles.logoutIconWrapper}>
                <Ionicons name="log-out-outline" size={22} color="#ef4444" />
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={[styles.menuLabel, { color: '#ef4444' }]}>Logout</Text>
                <Text style={styles.menuSub}>Sign out from your account</Text>
              </View>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </SafeAreaView>

      {/* Edit Profile Modal */}
      <Modal visible={editModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close-circle" size={32} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput style={styles.textInput} value={editName} onChangeText={setEditName} placeholder="Enter your name" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <TextInput style={styles.textInput} value={editPhone} onChangeText={setEditPhone} placeholder="Enter phone number" keyboardType="phone-pad" />
              </View>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={updating}>
                {updating ? <ActivityIndicator color="white" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Business Selection Modal */}
      <Modal
        visible={showBusinessDropdown}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBusinessDropdown(false)}
      >
        <TouchableOpacity
          style={styles.dropdownOverlay}
          activeOpacity={1}
          onPress={() => setShowBusinessDropdown(false)}
        >
          <View style={styles.dropdownContainer}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Select Business</Text>
              <TouchableOpacity onPress={() => setShowBusinessDropdown(false)}>
                <Ionicons name="close" size={24} color="#1e293b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.dropdownScroll}>
              {userBusinesses.map((business: any) => (
                <TouchableOpacity
                  key={business.id}
                  style={styles.dropdownItem}
                  onPress={() => handleBusinessSelect(business)}
                >
                  <View style={styles.dropdownItemLeft}>
                    <View style={styles.dropdownItemIcon}>
                      <Ionicons name="business" size={20} color="#bc36ad" />
                    </View>
                    <View style={styles.dropdownItemText}>
                      <Text style={styles.dropdownItemName}>{business.businessName}</Text>
                      <Text style={styles.dropdownItemType}>{business.category}</Text>
                    </View>
                  </View>
                  <View style={styles.dropdownItemRight}>
                    <View style={[
                      styles.statusBadge,
                      business.status === 'active' ? styles.statusActive : styles.statusPending
                    ]}>
                      <View style={[
                        styles.statusDot,
                        business.status === 'active' ? styles.statusDotActive : styles.statusDotPending
                      ]} />
                      <Text style={[
                        styles.statusText,
                        business.status === 'active' ? styles.statusTextActive : styles.statusTextPending
                      ]}>
                        {business.status === 'active' ? 'ACTIVE' : business.status?.toUpperCase() || 'PENDING'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#cbd5e1" />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.addBusinessBtn}
              onPress={() => {
                setShowBusinessDropdown(false);
                navigation.navigate('VendorRegistration');
              }}
            >
              <Ionicons name="add-circle" size={20} color="#bc36ad" />
              <Text style={styles.addBusinessText}>Add New Business</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Add Post Payment Modal */}
      <Modal visible={adModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Post Pincode Ad</Text>
              <TouchableOpacity onPress={() => setAdModalVisible(false)}>
                <Ionicons name="close-circle" size={32} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <View style={styles.paymentInfo}>
              <View style={styles.priceTag}>
                <Text style={styles.price}>₹99</Text>
              </View>
              <Text style={styles.paymentTitle}>Pincode Targeted Advertisement</Text>
              <Text style={styles.paymentDesc}>Your ad will be visible to users in your target pincode area on the home page</Text>
              
              <View style={styles.featuresList}>
                <View style={styles.featureItem}>
                  <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                  <Text style={styles.featureText}>Visible to users in your pincode</Text>
                </View>
                <View style={styles.featureItem}>
                  <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                  <Text style={styles.featureText}>Display on services home page</Text>
                </View>
                <View style={styles.featureItem}>
                  <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                  <Text style={styles.featureText}>30 days visibility</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={styles.payBtn} onPress={handleAddPostPayment}>
              <Text style={styles.payBtnText}>Pay ₹99 & Continue</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.payBtn, { backgroundColor: '#64748b', marginTop: 10 }]} 
              onPress={async () => {
                // Update the most recent payment status to success
                try {
                  const userId = auth.currentUser?.uid;
                  if (userId) {
                    const q = query(
                      collection(db, 'payments'),
                      where('userId', '==', userId)
                    );
                    const snapshot = await getDocs(q);
                    if (!snapshot.empty) {
                      const payments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
                      
                      // Sort by createdAt in descending order (client-side) to get most recent
                      const sortedPayments = payments.sort((a, b) => {
                        const dateA = a.createdAt?.toDate?.() ? a.createdAt.toDate().getTime() : 0;
                        const dateB = b.createdAt?.toDate?.() ? b.createdAt.toDate().getTime() : 0;
                        return dateB - dateA;
                      });
                      
                      if (sortedPayments.length > 0) {
                        const mostRecentPayment = sortedPayments[0];
                        await updateDoc(doc(db, 'payments', mostRecentPayment.id), {
                          status: 'success',
                          updatedAt: serverTimestamp(),
                        });
                      }
                    }
                  }
                } catch (error) {
                  console.error('Error updating payment status:', error);
                }
                
                setAdModalVisible(false);
                setAdFormModalVisible(true);
                Toast.show({ type: 'info', text1: 'Proceeding', text2: 'Ad form opened' });
              }}
            >
              <Text style={styles.payBtnText}>I have completed payment</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Ad Form Modal */}
      <Modal visible={adFormModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Your Ad</Text>
              <TouchableOpacity onPress={() => setAdFormModalVisible(false)}>
                <Ionicons name="close-circle" size={32} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ad Image</Text>
                <TouchableOpacity style={styles.imageUploadBox} onPress={handlePickImage}>
                  {adImage ? (
                    <Image source={{ uri: adImage }} style={styles.uploadedImage} />
                  ) : (
                    <View style={styles.uploadPlaceholder}>
                      <Ionicons name="image" size={32} color="#94a3b8" />
                      <Text style={styles.uploadText}>Tap to upload image</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ad Title</Text>
                <TextInput 
                  style={styles.textInput} 
                  value={adTitle} 
                  onChangeText={setAdTitle} 
                  placeholder="Enter ad title" 
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Target Pincodes</Text>
                <TextInput 
                  style={styles.textInput} 
                  value={pincodeQuery} 
                  onChangeText={setPincodeQuery} 
                  placeholder="Search by pincode, area or city" 
                  keyboardType="default"
                />

                {/* Suggestions List */}
                {pincodeSuggestions.length > 0 && (
                  <View style={styles.suggestionsContainer}>
                    {pincodeSuggestions.map((item) => (
                      <TouchableOpacity
                        key={item.pincode}
                        style={styles.suggestionItem}
                        onPress={() => {
                          if (!adPincodes.includes(item.pincode)) {
                            setAdPincodes([...adPincodes, item.pincode]);
                          }
                          setPincodeQuery('');
                        }}
                      >
                        <Ionicons name="location-outline" size={16} color="#475569" style={{ marginRight: 8 }} />
                        <Text style={styles.suggestionText}>
                          {item.pincode} - {item.area}, {item.city} ({item.state})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Show custom option if input is 6 digit number and not in suggestions/array */}
                {/^\d{6}$/.test(pincodeQuery) && !pincodeSuggestions.some(s => s.pincode === pincodeQuery) && (
                  <View style={styles.suggestionsContainer}>
                    <TouchableOpacity
                      style={styles.suggestionItem}
                      onPress={() => {
                        if (!adPincodes.includes(pincodeQuery)) {
                          setAdPincodes([...adPincodes, pincodeQuery]);
                        }
                        setPincodeQuery('');
                      }}
                    >
                      <Ionicons name="add-circle-outline" size={16} color="#2563EB" style={{ marginRight: 8 }} />
                      <Text style={[styles.suggestionText, { color: '#2563EB', fontWeight: 'bold' }]}>
                        Add "{pincodeQuery}" as custom pincode
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Selected Pincodes Chips */}
                {adPincodes.length > 0 && (
                  <View style={styles.chipsContainer}>
                    {adPincodes.map((pin) => {
                      const detail = PINCODES.find(p => p.pincode === pin);
                      return (
                        <View key={pin} style={styles.chip}>
                          <Text style={styles.chipText}>
                            {pin} {detail ? `(${detail.city})` : ''}
                          </Text>
                          <TouchableOpacity
                            style={styles.chipRemoveBtn}
                            onPress={() => setAdPincodes(adPincodes.filter(p => p !== pin))}
                          >
                            <Ionicons name="close-circle" size={16} color="#475569" />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Description</Text>
                <TextInput 
                  style={[styles.textInput, { height: 100, textAlignVertical: 'top' }]} 
                  value={adDescription} 
                  onChangeText={setAdDescription} 
                  placeholder="Describe your ad" 
                  multiline
                />
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSubmitAd} disabled={adLoading}>
                {adLoading ? <ActivityIndicator color="white" /> : <Text style={styles.saveBtnText}>Submit Ad</Text>}
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const StatCard = ({ icon, label, value, color }: any) => (
  <TouchableOpacity style={styles.statCard}>
    <View style={[styles.statIconWrapper, { backgroundColor: color + '15' }]}>
      <Ionicons name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdfdfd' },
  safeArea: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  appBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15 },
  logoText: { fontSize: 24, fontWeight: '900', color: '#8eabeb', letterSpacing: -1 },
  appBarIcons: { flexDirection: 'row', gap: 15 },
  iconContainer: { padding: 4 },
  profileCard: { marginHorizontal: 20, borderRadius: 24, padding: 20, marginTop: 5 },
  profileHeader: { flexDirection: 'row', alignItems: 'center' },
  avatarContainer: { position: 'relative' },
  avatarPlaceholder: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'white' },
  editIconBadge: { position: 'absolute', bottom: -2, right: -2, backgroundColor: 'white', padding: 5, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  profileInfo: { marginLeft: 15, flex: 1 },
  profileName: { fontSize: 18, fontWeight: '900', color: '#1e293b' },
  profileSubText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  editBtn: { backgroundColor: '#F8FAFC', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  editBtnText: { color: '#2563EB', fontSize: 12, fontWeight: '900' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 25, gap: 10 },
  statCard: { flex: 1, backgroundColor: 'white', borderRadius: 20, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#f1f5f9' },
  statIconWrapper: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  statValue: { fontSize: 16, fontWeight: '900', color: '#1e293b' },
  statLabel: { fontSize: 10, color: '#94a3b8', fontWeight: 'bold' },
  menuContainer: { marginTop: 25, marginHorizontal: 20, backgroundColor: 'white', borderRadius: 24, padding: 10, borderWidth: 1, borderColor: '#f1f5f9' },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  menuIconWrapper: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  menuTextContainer: { flex: 1 },
  menuLabel: { fontSize: 14, fontWeight: '900', color: '#1e293b' },
  menuSub: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginTop: 2 },
  logoutItem: { borderBottomWidth: 0 },
  logoutIconWrapper: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#fee2e2', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, minHeight: 350 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: '900', color: '#1e293b' },
  modalForm: { gap: 15 },
  inputGroup: { gap: 8 },
  inputLabel: { fontSize: 14, fontWeight: 'bold', color: '#475569' },
  textInput: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 15, height: 50, fontSize: 16 },
  saveBtn: { backgroundColor: '#8eabeb', height: 55, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  
  // Business Dropdown Styles
  dropdownOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' },
  dropdownContainer: { backgroundColor: 'white', borderRadius: 16, width: '90%', maxHeight: '80%', overflow: 'hidden' },
  dropdownHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  dropdownTitle: { fontSize: 18, fontWeight: '900', color: '#1e293b' },
  dropdownScroll: { maxHeight: 400 },
  dropdownItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  dropdownItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  dropdownItemIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#bc36ad15', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  dropdownItemText: { flex: 1 },
  dropdownItemName: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginBottom: 4 },
  dropdownItemType: { fontSize: 13, color: '#64748b' },
  dropdownItemRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, gap: 4 },
  statusActive: { backgroundColor: '#dcfce7' },
  statusPending: { backgroundColor: '#fef3c7' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusDotActive: { backgroundColor: '#10b981' },
  statusDotPending: { backgroundColor: '#f59e0b' },
  statusText: { fontSize: 10, fontWeight: 'bold' },
  statusTextActive: { color: '#166534' },
  statusTextPending: { color: '#92400e' },
  addBusinessBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9', gap: 8 },
  addBusinessText: { fontSize: 15, fontWeight: 'bold', color: '#bc36ad' },
  
  // Boost & Ad Cards
  boostCard: { marginHorizontal: 20, marginTop: 20, borderRadius: 20, overflow: 'hidden', shadowColor: '#8eabeb', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 6 },
  adCard: { marginHorizontal: 20, marginTop: 14, marginBottom: 10, borderRadius: 20, overflow: 'hidden', shadowColor: '#f59e0b', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 6 },
  boostGradient: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20 },
  boostIconWrap: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center', alignItems: 'center' },
  boostTitle: { fontSize: 15, fontWeight: '900', color: 'white', marginBottom: 2 },
  boostSub: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  boostArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },

  // Payment Modal Styles
  paymentInfo: { alignItems: 'center', paddingVertical: 20 },
  priceTag: { backgroundColor: '#dcfce7', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginBottom: 15 },
  price: { fontSize: 28, fontWeight: 'bold', color: '#166534' },
  paymentTitle: { fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 8, textAlign: 'center' },
  paymentDesc: { fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 20 },
  featuresList: { width: '100%', gap: 12 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { fontSize: 13, color: '#475569', fontWeight: '500' },
  payBtn: { backgroundColor: '#bc36ad', height: 55, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  payBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  
  // Ad Form Styles
  imageUploadBox: { height: 150, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: '#e2e8f0', backgroundColor: '#f8fafc', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  uploadedImage: { width: '100%', height: '100%' },
  uploadPlaceholder: { alignItems: 'center' },
  uploadText: { fontSize: 12, color: '#94a3b8', marginTop: 8 },

  // Pincode Suggestions and Chips Styles
  suggestionsContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
    maxHeight: 200,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    zIndex: 1000,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  suggestionText: {
    fontSize: 14,
    color: '#334155',
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 20,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 4,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e40af',
  },
  chipRemoveBtn: {
    padding: 2,
  },
});
