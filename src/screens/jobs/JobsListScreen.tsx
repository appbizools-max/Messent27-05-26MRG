import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  TouchableOpacity, 
  TextInput, 
  StyleSheet, 
  Image,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
  Alert,
  Modal,
  Dimensions,
  ScrollView
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../services/firebase';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';

const AP_DISTRICTS = [
  'Anantapur', 'Chittoor', 'East Godavari', 'Guntur', 'Krishna', 'Kurnool', 
  'Prakasam', 'Srikakulam', 'Sri Potti Sriramulu Nellore', 'Visakhapatnam', 
  'Vizianagaram', 'West Godavari', 'YSR Kadapa', 'Parvathipuram Manyam', 
  'Alluri Sitharama Raju', 'Anakapalli', 'Kakinada', 'Konaseema', 'Eluru', 
  'NTR', 'Bapatla', 'Palnadu', 'Nandyal', 'Sri Sathya Sai', 'Annamayya', 'Tirupati'
];

const TELANGANA_DISTRICTS = [
  'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial', 
  'Jangaon', 'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 
  'Karimnagar', 'Khammam', 'Kumuram Bheem Asifabad', 'Mahabubabad', 'Mahabubnagar', 
  'Mancherial', 'Medak', 'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 
  'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Ranga Reddy', 
  'Sangareddy', 'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri'
];

const ALL_LOCATIONS = ['All Locations', ...AP_DISTRICTS, ...TELANGANA_DISTRICTS].sort((a, b) => {
  if (a === 'All Locations') return -1;
  if (b === 'All Locations') return 1;
  return a.localeCompare(b);
});

const JOB_CATEGORIES = [
  'All Categories', 'Private Jobs', 'Central Govt', 'State Govt', // Government job categories first
  'Software Development', 'Graphic Design', 'Digital Marketing', 
  'Sales & Marketing', 'Customer Support', 'Accounting', 
  'Teaching/Education', 'Construction/Civil', 'Other'
];

const JOB_TYPES = ['All Types', 'Full Time', 'Part Time', 'Contract', 'Freelance', 'Internship', 'Work From Home'];
const EXPERIENCE_RANGES = ['All Experience', 'Fresher', '1-2 Years', '2-5 Years', '5+ Years'];

export default function JobsListScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { category } = route?.params || { category: 'All Jobs' };
  
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Filter States
  const [selectedLocation, setSelectedLocation] = useState<string>('All Locations');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All Categories');
  
  // Set category filter when category prop changes
  useEffect(() => {
    if (category && category !== 'View all' && category !== 'All Jobs') {
      setSelectedCategoryFilter(category);
      
      // Reset type and experience filters for government categories
      if (category === 'Central Govt' || category === 'State Govt' ||
          category === t('jobs.central_govt') || category === t('jobs.state_govt')) {
        setSelectedType('All Types');
        setSelectedExperience('All Experience');
      }
    } else {
      setSelectedCategoryFilter('All Categories');
    }
  }, [category, t]);
  const [selectedType, setSelectedType] = useState<string>('All Types');
  const [selectedExperience, setSelectedExperience] = useState<string>('All Experience');

  // Check if current category is a government job category (admin panel only)
  const isGovernmentCategory = selectedCategoryFilter === 'Central Govt' || selectedCategoryFilter === 'State Govt' || 
                                selectedCategoryFilter === t('jobs.central_govt') || selectedCategoryFilter === t('jobs.state_govt');

  // Modal Visibility States
  const [filterModal, setFilterModal] = useState<'' | 'location' | 'category' | 'type' | 'experience'>('');
  const [searchDistrictQuery, setSearchDistrictQuery] = useState('');
  const [selectedState, setSelectedState] = useState<'Andhra Pradesh' | 'Telangana' | null>(null);

  useEffect(() => {
    // Listen to all active jobs real-time
    const q = query(collection(db, 'jobs'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allJobs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      const visibleSortedJobs = allJobs
        .filter((j: any) => j.status !== 'Hidden')
        .sort((a: any, b: any) => {
          // Priority 1: Top Visibility
          if (a.isTopVisibility && !b.isTopVisibility) return -1;
          if (!a.isTopVisibility && b.isTopVisibility) return 1;
          
          // Priority 2: Date
          const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
          const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
          return dateB - dateA;
        });

      setJobs(visibleSortedJobs);
      setLoading(false);
      setRefreshing(false);
    }, (error) => {
      console.error("Error fetching jobs:", error);
      setLoading(false);
      setRefreshing(false);
    });

    return () => unsubscribe();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // Reload state triggers react listener naturally
  }, []);

  const filteredJobs = jobs.filter(job => {
    // 1. Search Query Filter
    const matchesSearch = searchQuery === '' || 
      job.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.company?.toLowerCase().includes(searchQuery.toLowerCase());
      
    const selectedLocationLower = selectedLocation?.toLowerCase() || '';
    const selectedLocationBase = selectedLocationLower ? selectedLocationLower.split(',')[0].trim() : '';

    // 2. Location (District) Filter
    const matchesLocation = selectedLocation === 'All Locations' || 
      (job.location && (
        job.location.toLowerCase() === selectedLocationLower ||
        (selectedLocationBase && job.location.toLowerCase().includes(selectedLocationBase)) ||
        selectedLocationLower.includes(job.location.toLowerCase().trim())
      ));
      
    // 3. Category Filter - Handle Government Job Categories
    let matchesCategory = selectedCategoryFilter === 'All Categories' || 
      selectedCategoryFilter === 'All Jobs';
    
    if (!matchesCategory && job.category) {
      const jobCategory = job.category.toLowerCase();
      const filterCategory = selectedCategoryFilter.toLowerCase();
      
      // Handle government job categories with robust matching
      if (filterCategory === 'private jobs') {
        matchesCategory = jobCategory === 'private jobs' || 
                        jobCategory.includes('private');
      } else if (filterCategory === 'central govt') {
        matchesCategory = jobCategory === 'central govt' || 
                        (jobCategory.includes('central') && 
                         (jobCategory.includes('govt') || jobCategory.includes('government')));
      } else if (filterCategory === 'state govt') {
        matchesCategory = jobCategory === 'state govt' || 
                        (jobCategory.includes('state') && 
                         (jobCategory.includes('govt') || jobCategory.includes('government'))) &&
                        !jobCategory.includes('central');
      } else {
        // Contains match for other categories
        matchesCategory = jobCategory === filterCategory || 
                        jobCategory.includes(filterCategory);
      }
    }

    // 3.1. Admin Source Filter for Government Jobs
    let matchesSource = true;
    if (isGovernmentCategory && matchesCategory) {
      // Only show jobs posted by admin for government categories
      matchesSource = job.source === 'Admin';
    }
      
    // 4. Job Type Filter - Skip for government categories
    let matchesType = true;
    if (!isGovernmentCategory) {
      matchesType = selectedType === 'All Types' || 
        (job.jobType && job.jobType.toLowerCase() === selectedType.toLowerCase());
    }
      
    // 5. Work Experience Filter - Skip for government categories
    let matchesExperience = selectedExperience === 'All Experience';
    if (!matchesExperience && job.experience) {
      const expStr = job.experience.toLowerCase();
      if (selectedExperience === 'Fresher') {
        matchesExperience = expStr.includes('fresh') || expStr.includes('0') || expStr.includes('no');
      } else if (selectedExperience === '1-2 Years') {
        matchesExperience = expStr.includes('1') || expStr.includes('2');
      } else if (selectedExperience === '2-5 Years') {
        matchesExperience = expStr.includes('2') || expStr.includes('3') || expStr.includes('4') || expStr.includes('5');
      } else if (selectedExperience === '5+ Years') {
        matchesExperience = expStr.includes('5') || expStr.includes('6') || expStr.includes('7') || expStr.includes('8') || expStr.includes('9') || expStr.includes('10');
      }
    }

    return matchesSearch && matchesLocation && matchesCategory && matchesSource && matchesType && matchesExperience;
  });

  const getStatusBadge = (status: string) => {
    if (status === 'Expired') return { label: t('jobs_list.closed'), color: '#EF4444' };
    if (status === 'Soon') return { label: t('jobs_list.ending_soon'), color: '#F59E0B' };
    return { label: t('jobs_list.active'), color: '#10B981' };
  };

  const renderJobItem = ({ item }: any) => {
    const badge = getStatusBadge(item.status);
    
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        style={[styles.premiumCard, item.status === 'Expired' && { opacity: 0.7 }]}
        onPress={() => navigation.navigate('JobDetail', { jobId: item.id })}
      >
        <View style={styles.cardMain}>
          <View style={styles.cardLogoContainer}>
            <View style={styles.cardLogoInner}>
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.fullImage} resizeMode="cover" />
              ) : (
                <MaterialCommunityIcons name="bank" size={24} color="#bc36ad" />
              )}
            </View>
            {item.isVerified && (
              <View style={styles.cardVerifiedBadge}>
                <MaterialCommunityIcons name="check-decagram" size={10} color="#fff" />
              </View>
            )}
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
              <View style={[styles.cardTypeChip, { backgroundColor: '#f3e8ff' }]}>
                 <Text style={styles.cardTypeChipText}>{item.type?.split(' ')[0] || item.jobType?.split(' ')[0] || 'FT'}</Text>
              </View>
            </View>
            
            <View style={styles.cardCompanyRow}>
              <Text style={styles.cardCompany} numberOfLines={1}>{item.company}</Text>
              {badge && (
                <View style={[styles.cardStatusBadge, { backgroundColor: badge.color + '15' }]}>
                  <Text style={[styles.cardStatusText, { color: badge.color }]}>{badge.label}</Text>
                </View>
              )}
            </View>

            {item.address && (
              <View style={[styles.cardCompanyRow, { marginTop: 4 }]}>
                <Ionicons name="map-outline" size={12} color="#bc36ad" style={{ marginRight: 4 }} />
                <Text style={[styles.cardCompany, { color: '#bc36ad', fontSize: 11, fontWeight: '700' }]} numberOfLines={1}>
                  {item.address}
                </Text>
              </View>
            )}

            <View style={styles.cardMetaRow}>
              <View style={styles.cardMetaItem}>
                <Ionicons name="location-outline" size={12} color="#94a3b8" />
                <Text style={styles.cardMetaText}>{item.location?.split(',')[0]}</Text>
              </View>
              <View style={styles.cardMetaDivider} />
              <View style={styles.cardMetaItem}>
                <Ionicons name="briefcase-outline" size={12} color="#94a3b8" />
                <Text style={styles.cardMetaText}>{item.experience || t('jobs_list.fresher')}</Text>
              </View>
              <View style={styles.cardMetaDivider} />
              <View style={styles.cardMetaItem}>
                <Ionicons name="time-outline" size={12} color="#94a3b8" />
                <Text style={styles.cardMetaText}>{item.lastDate ? t('jobs_list.ending_soon') : t('jobs_list.active')}</Text>
              </View>
            </View>
          </View>
        </View>
        
        <View style={styles.cardFooter}>
          <View style={styles.cardSalaryContainer}>
             <Text style={styles.cardSalaryLabel}>{t('jobs_list.est_salary')}</Text>
             <Text style={styles.cardSalaryValue}>{item.salary || t('jobs_list.negotiable')}</Text>
          </View>
          <View style={styles.cardActionBtn}>
             <Text style={styles.cardActionText}>{t('jobs_list.view_details')}</Text>
             <Ionicons name="chevron-forward" size={12} color="#bc36ad" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (selectedLocation !== 'All Locations') count++;
    if (selectedCategoryFilter !== 'All Categories' && selectedCategoryFilter !== 'All Jobs') count++;
    if (selectedType !== 'All Types') count++;
    if (selectedExperience !== 'All Experience') count++;
    return count;
  };

  const clearFilters = () => {
    setSelectedLocation('All Locations');
    setSelectedCategoryFilter('All Categories');
    setSelectedType('All Types');
    setSelectedExperience('All Experience');
    setSearchQuery('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#1E293B" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {selectedCategoryFilter === 'All Categories' ? 'Search Jobs' : selectedCategoryFilter}
            </Text>
            <Text style={styles.headerSubtitle}>{filteredJobs.length} {t('jobs_list.vacancies')}</Text>
          </View>
        </View>
        
        {getActiveFilterCount() > 0 && (
          <TouchableOpacity style={styles.clearFilterBtn} onPress={clearFilters}>
            <Text style={styles.clearFilterText}>Reset</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Admin Jobs Info Banner - Shows for government categories */}
      {isGovernmentCategory && (
        <View style={styles.adminInfoBanner}>
          <Ionicons name="shield-checkmark" size={16} color="#2563EB" />
          <Text style={styles.adminInfoText}>Government jobs are managed by admin panel</Text>
        </View>
      )}
      
      {/* Search and Filters Segment */}
      <View style={styles.searchFilterContainer}>
        <View style={styles.searchRow}>
          <Ionicons name="search" size={20} color="#94A3B8" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('jobs_list.search_placeholder')}
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Pills list */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsScroll} contentContainerStyle={styles.pillsContent}>
          {/* Location filter pill */}
          <TouchableOpacity 
            style={[styles.filterPill, selectedLocation !== 'All Locations' && styles.activePill]}
            onPress={() => setFilterModal('location')}
            activeOpacity={0.7}
          >
            <Ionicons name="location" size={14} color={selectedLocation !== 'All Locations' ? 'white' : '#bc36ad'} />
            <Text style={[styles.pillText, selectedLocation !== 'All Locations' && styles.activePillText]}>
              {selectedLocation}
            </Text>
            <Ionicons name="chevron-down" size={12} color={selectedLocation !== 'All Locations' ? 'white' : '#cbd5e1'} />
          </TouchableOpacity>

          {/* Category filter pill */}
          <TouchableOpacity 
            style={[styles.filterPill, selectedCategoryFilter !== 'All Categories' && selectedCategoryFilter !== 'All Jobs' && styles.activePill]}
            onPress={() => setFilterModal('category')}
            activeOpacity={0.7}
          >
            <Ionicons name="grid" size={14} color={selectedCategoryFilter !== 'All Categories' && selectedCategoryFilter !== 'All Jobs' ? 'white' : '#bc36ad'} />
            <Text style={[styles.pillText, selectedCategoryFilter !== 'All Categories' && selectedCategoryFilter !== 'All Jobs' && styles.activePillText]}>
              {selectedCategoryFilter}
            </Text>
            <Ionicons name="chevron-down" size={12} color={selectedCategoryFilter !== 'All Categories' && selectedCategoryFilter !== 'All Jobs' ? 'white' : '#cbd5e1'} />
          </TouchableOpacity>

          {/* Job Type filter pill - Hide for government categories */}
          {!isGovernmentCategory && (
            <TouchableOpacity 
              style={[styles.filterPill, selectedType !== 'All Types' && styles.activePill]}
              onPress={() => setFilterModal('type')}
              activeOpacity={0.7}
            >
              <Ionicons name="time" size={14} color={selectedType !== 'All Types' ? 'white' : '#bc36ad'} />
              <Text style={[styles.pillText, selectedType !== 'All Types' && styles.activePillText]}>
                {selectedType}
              </Text>
              <Ionicons name="chevron-down" size={12} color={selectedType !== 'All Types' ? 'white' : '#cbd5e1'} />
            </TouchableOpacity>
          )}

          {/* Experience filter pill - Hide for government categories */}
          {!isGovernmentCategory && (
            <TouchableOpacity 
              style={[styles.filterPill, selectedExperience !== 'All Experience' && styles.activePill]}
              onPress={() => setFilterModal('experience')}
              activeOpacity={0.7}
            >
              <Ionicons name="briefcase" size={14} color={selectedExperience !== 'All Experience' ? 'white' : '#bc36ad'} />
              <Text style={[styles.pillText, selectedExperience !== 'All Experience' && styles.activePillText]}>
                {selectedExperience}
              </Text>
              <Ionicons name="chevron-down" size={12} color={selectedExperience !== 'All Experience' ? 'white' : '#cbd5e1'} />
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#bc36ad" />
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          renderItem={renderJobItem}
          keyExtractor={item => item.id}
          contentContainerStyle={{ ...styles.listContent, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh} 
              colors={['#bc36ad']}
              tintColor="#bc36ad" 
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="text-box-search-outline" size={60} color="#E2E8F0" />
              <Text style={styles.emptyText}>
                {isGovernmentCategory 
                  ? "No government job listings available. These are managed by admin panel." 
                  : "No job listings match your active filters."}
              </Text>
            </View>
          }
        />
      )}

      {/* Filter Selection Modal */}
      <Modal visible={filterModal !== ''} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {filterModal === 'location' && selectedState !== null && (
                  <TouchableOpacity 
                    onPress={() => {
                      setSelectedState(null);
                      setSearchDistrictQuery('');
                    }}
                    style={{ marginRight: 4, padding: 4 }}
                  >
                    <Ionicons name="arrow-back" size={24} color="#bc36ad" />
                  </TouchableOpacity>
                )}
                <Text style={styles.modalTitle}>
                  {filterModal === 'location' 
                    ? (selectedState === null ? 'Select State' : `${selectedState} Districts`)
                    : `Select ${filterModal === 'category' ? 'Job Category' : filterModal === 'type' ? 'Job Type' : 'Experience'}`
                  }
                </Text>
              </View>
              <TouchableOpacity onPress={() => {
                setFilterModal('');
                setSelectedState(null);
                setSearchDistrictQuery('');
              }}>
                <Ionicons name="close-circle" size={32} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {filterModal === 'location' && selectedState === null ? (
              /* Region Selection Screen */
              <View style={styles.stateSelectionContainer}>
                <Text style={styles.stateHelpText}>Select a region to choose the exact location:</Text>
                
                {/* Special "All Locations" Option */}
                <TouchableOpacity 
                  style={[styles.allLocationsBtn, selectedLocation === 'All Locations' && styles.selectedAllLocationsBtn]} 
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedLocation('All Locations');
                    setFilterModal('');
                  }}
                >
                  <Ionicons name="globe-outline" size={20} color={selectedLocation === 'All Locations' ? '#bc36ad' : '#64748b'} />
                  <Text style={[styles.allLocationsText, selectedLocation === 'All Locations' && styles.selectedAllLocationsText]}>All Locations (Anywhere)</Text>
                  {selectedLocation === 'All Locations' && <Ionicons name="checkmark-circle" size={20} color="#bc36ad" />}
                </TouchableOpacity>

                <View style={styles.stateCardsColumn}>
                  {/* Andhra Pradesh */}
                  <TouchableOpacity 
                    style={[styles.stateWideCard, { borderColor: '#fbcfe8', backgroundColor: '#fdf2f8' }]} 
                    activeOpacity={0.8}
                    onPress={() => setSelectedState('Andhra Pradesh')}
                  >
                    <View style={[styles.stateWideIconBox, { backgroundColor: '#db2777' }]}>
                      <Ionicons name="map" size={24} color="white" />
                    </View>
                    <View style={styles.stateWideTextContent}>
                      <Text style={styles.stateWideTitle}>Andhra Pradesh</Text>
                      <Text style={styles.stateWideSub}>Explore 26 Districts</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#db2777" />
                  </TouchableOpacity>

                  {/* Telangana */}
                  <TouchableOpacity 
                    style={[styles.stateWideCard, { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' }]} 
                    activeOpacity={0.8}
                    onPress={() => setSelectedState('Telangana')}
                  >
                    <View style={[styles.stateWideIconBox, { backgroundColor: '#7c3aed' }]}>
                      <Ionicons name="location" size={24} color="white" />
                    </View>
                    <View style={styles.stateWideTextContent}>
                      <Text style={styles.stateWideTitle}>Telangana</Text>
                      <Text style={styles.stateWideSub}>Explore 33 Districts</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#7c3aed" />
                  </TouchableOpacity>

                  {/* Bangalore (Direct Select) */}
                  <TouchableOpacity 
                    style={[styles.stateWideCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]} 
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedLocation('Bangalore, Karnataka');
                      setFilterModal('');
                    }}
                  >
                    <View style={[styles.stateWideIconBox, { backgroundColor: '#16a34a' }]}>
                      <Ionicons name="business" size={24} color="white" />
                    </View>
                    <View style={styles.stateWideTextContent}>
                      <Text style={styles.stateWideTitle}>Bangalore</Text>
                      <Text style={styles.stateWideSub}>Karnataka (Direct Select)</Text>
                    </View>
                    <Ionicons name="checkmark-circle" size={20} color="#16a34a" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                {/* Search field if Location Selector is active */}
                {filterModal === 'location' && selectedState !== null && (
                  <View style={styles.modalSearchContainer}>
                    <Ionicons name="search" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
                    <TextInput
                      style={styles.modalSearchInput}
                      placeholder={`Search in ${selectedState}...`}
                      placeholderTextColor="#94a3b8"
                      value={searchDistrictQuery}
                      onChangeText={setSearchDistrictQuery}
                    />
                  </View>
                )}

                <FlatList
                  data={
                    filterModal === 'location' ? (selectedState === 'Andhra Pradesh' ? AP_DISTRICTS : TELANGANA_DISTRICTS).filter(loc => loc.toLowerCase().includes((searchDistrictQuery || '').toLowerCase())) :
                    filterModal === 'category' ? JOB_CATEGORIES :
                    filterModal === 'type' ? JOB_TYPES : EXPERIENCE_RANGES
                  }
                  keyExtractor={(item) => item}
                  renderItem={({ item }) => (
                    <TouchableOpacity 
                      style={[
                        styles.modalItem,
                        (filterModal === 'location' && selectedLocation === item) && styles.selectedModalItem,
                        (filterModal === 'category' && selectedCategoryFilter === item) && styles.selectedModalItem,
                        (filterModal === 'type' && selectedType === item) && styles.selectedModalItem,
                        (filterModal === 'experience' && selectedExperience === item) && styles.selectedModalItem,
                      ]}
                      onPress={() => {
                        if (filterModal === 'location') setSelectedLocation(item);
                        if (filterModal === 'category') setSelectedCategoryFilter(item);
                        if (filterModal === 'type') setSelectedType(item);
                        if (filterModal === 'experience') setSelectedExperience(item);
                        setFilterModal('');
                        setSelectedState(null);
                        setSearchDistrictQuery('');
                      }}
                    >
                      <Text style={[
                        styles.modalItemText,
                        ((filterModal === 'location' && selectedLocation === item) ||
                         (filterModal === 'category' && selectedCategoryFilter === item) ||
                         (filterModal === 'type' && selectedType === item) ||
                         (filterModal === 'experience' && selectedExperience === item)) && styles.selectedModalItemText
                      ]}>{item}</Text>
                      
                      {((filterModal === 'location' && selectedLocation === item) ||
                        (filterModal === 'category' && selectedCategoryFilter === item) ||
                        (filterModal === 'type' && selectedType === item) ||
                        (filterModal === 'experience' && selectedExperience === item)) ? (
                          <Ionicons name="checkmark-circle" size={20} color="#bc36ad" />
                        ) : (
                          <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
                        )}
                    </TouchableOpacity>
                  )}
                />
              </>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#bc36ad',
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  clearFilterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fee2e2'
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444'
  },
  adminInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  adminInfoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e40af',
    marginLeft: 8,
  },
  
  searchFilterContainer: {
    backgroundColor: 'white',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    marginHorizontal: 20,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
  },
  pillsScroll: {
    marginTop: 10,
  },
  pillsContent: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
    paddingBottom: 4
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fcf6fc',
    borderWidth: 1.2,
    borderColor: '#fae8ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6
  },
  activePill: {
    backgroundColor: '#bc36ad',
    borderColor: '#bc36ad'
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#bc36ad'
  },
  activePillText: {
    color: 'white'
  },

  listContent: {
    paddingBottom: 40,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginTop: 16,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  cardMain: { flexDirection: 'row' },
  cardLogoContainer: { position: 'relative', marginRight: 14 },
  cardLogoInner: {
    width: 52,
    height: 52,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    overflow: 'hidden',
  },
  fullImage: { width: '100%', height: '100%' },
  cardVerifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#bc36ad',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  cardInfo: { flex: 1 },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1e293b', flex: 1, marginRight: 8 },
  cardTypeChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  cardTypeChipText: { fontSize: 9, fontWeight: '800', color: '#bc36ad', textTransform: 'uppercase' },
  cardCompanyRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  cardCompany: { fontSize: 13, fontWeight: '600', color: '#64748b', marginRight: 8 },
  cardStatusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  cardStatusText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase' },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  cardMetaItem: { flexDirection: 'row', alignItems: 'center' },
  cardMetaText: { fontSize: 11, color: '#94a3b8', marginLeft: 4, fontWeight: '600' },
  cardMetaDivider: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#cbd5e1', marginHorizontal: 8 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
  },
  cardSalaryContainer: { flexDirection: 'column' },
  cardSalaryLabel: { fontSize: 9, fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardSalaryValue: { fontSize: 13, fontWeight: '800', color: '#1e293b', marginTop: 1 },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fdf4ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  cardActionText: { fontSize: 11, fontWeight: '800', color: '#bc36ad', marginRight: 4 },
  
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 40
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 15,
    textAlign: 'center',
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 18, fontWeight: '900', color: '#1e293b' },
  modalSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 15
  },
  modalSearchInput: { flex: 1, fontSize: 14, color: '#1e293b' },
  modalItem: { paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: '#f8fafc', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selectedModalItem: { backgroundColor: '#fdf4ff', borderRadius: 8, paddingHorizontal: 10 },
  modalItemText: { fontSize: 15, color: '#334155', fontWeight: '600' },
  selectedModalItemText: { color: '#bc36ad', fontWeight: 'bold' },

  stateSelectionContainer: { paddingVertical: 10 },
  stateHelpText: { fontSize: 14, color: '#64748b', fontWeight: '600', marginBottom: 16 },
  stateCardsColumn: { flexDirection: 'column', gap: 14 },
  stateWideCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 20, 
    borderWidth: 1.5,
  },
  stateWideIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  stateWideTextContent: { flex: 1 },
  stateWideTitle: { fontSize: 16, fontWeight: '900', color: '#1e293b', marginBottom: 4 },
  stateWideSub: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  
  allLocationsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 15,
    gap: 10
  },
  selectedAllLocationsBtn: {
    backgroundColor: '#fdf4ff',
    borderColor: '#bc36ad',
  },
  allLocationsText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#334155'
  },
  selectedAllLocationsText: {
    color: '#bc36ad'
  }
});
