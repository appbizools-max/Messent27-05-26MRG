import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

export default function SelectionScreen({ navigation }: any) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={['#f8fafc', '#fdf2f8']}
      style={{ flex: 1 }}
    >
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40, paddingTop: insets.top + 10 }}
        showsVerticalScrollIndicator={false}
        className="px-4"
      >

        {/* Top Header */}
        <View className="mb-8 mt-2 relative">
          <View className="flex-row items-center justify-center mb-4 mt-2">
            <Text className="text-4xl font-black tracking-widest text-[#be185d]">MEESENT</Text>
          </View>

          <TouchableOpacity className="absolute right-0 top-0 p-2">
            <Ionicons name="notifications-outline" size={26} color="black" />
            <View className="absolute top-2 right-2 w-2.5 h-2.5 bg-pink-500 rounded-full border border-white" />
          </TouchableOpacity>

          <Text className="text-2xl font-black text-black mb-2 text-center">
            {t('selection.header_title', 'What do you need today?')}
          </Text>
          <Text className="text-gray-500 text-[13px] font-medium mb-6 text-center">
            {t('selection.header_subtitle', 'Select a service to start your journey')}
          </Text>

          <TouchableOpacity
            onPress={() => navigation.navigate('Language')}
            className="flex-row items-center bg-white px-5 py-2.5 rounded-xl shadow-sm shadow-pink-100/50"
            style={{ alignSelf: 'center', borderWidth: 1, borderColor: '#fce7f3' }}
          >
            <Ionicons name="globe-outline" size={18} color="#be185d" />
            <Text className="text-[#be185d] ml-2 font-bold text-[13px]">
              {t('sidebar.change_language', 'Change Language')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Jobs Card */}
        <TouchableOpacity
          onPress={() => navigation.navigate('JobsWorld')}
          className="bg-white rounded-3xl shadow-sm shadow-pink-100/50 mb-5 p-4 border border-pink-50/50"
        >
          <View className="flex-row justify-between mb-4">
            <View className="flex-1 pr-2 mt-1">
              <Text className="text-[#be185d] text-lg font-bold mb-1.5">
                {t('selection.jobs_title', 'Meesent Jobs')}
              </Text>
              <Text className="text-gray-500 text-[11px] leading-relaxed">
                {t('selection.jobs_subtitle', 'Explore local opportunities &\ndaily work updates')}
              </Text>
            </View>
            <View className="w-28 h-20 relative">
              <Image
                source={{ uri: 'https://img.icons8.com/fluency/96/briefcase.png' }}
                className="w-12 h-12 absolute top-2 left-0"
                resizeMode="contain"
              />
              <Image
                source={{ uri: 'https://img.icons8.com/color/96/search-client.png' }}
                className="w-12 h-12 absolute top-0 right-0"
                resizeMode="contain"
              />
              <Image
                source={{ uri: 'https://img.icons8.com/color/96/handshake.png' }}
                className="w-12 h-12 absolute bottom-[-4px] left-6"
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Footer Tabs inside Jobs Card */}
          <View className="flex-row items-center justify-between pt-3 border-t border-gray-50 mt-1 pb-1">
            <View className="flex-row items-center flex-1 justify-center">
              <Image source={{ uri: 'https://img.icons8.com/fluency/48/museum.png' }} className="w-5 h-5 mr-1.5" />
              <Text className="text-[10px] font-bold text-gray-800">Govt. Jobs</Text>
            </View>
            <View className="w-[1px] h-6 bg-gray-100" />
            <View className="flex-row items-center flex-1 justify-center">
              <Image source={{ uri: 'https://img.icons8.com/color/48/briefcase.png' }} className="w-5 h-5 mr-1.5" />
              <Text className="text-[10px] font-bold text-gray-800">Private Jobs</Text>
            </View>
            <View className="w-[1px] h-6 bg-gray-100" />
            <View className="flex-row items-center flex-1 justify-center">
              <Ionicons name="time-outline" size={16} color="#6366f1" style={{ marginRight: 4 }} />
              <Text className="text-[10px] font-bold text-gray-800">Part-time Jobs</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* MART Card */}
        <TouchableOpacity
          onPress={() => navigation.navigate('ServicesWorld')}
          className="bg-white rounded-3xl shadow-sm shadow-pink-100/50 mb-5 border border-pink-50/50 overflow-hidden pb-4"
        >
          {/* Top Row: MART Tag, Avatars, Call Icon */}
          <View className="items-center">
            <View className="bg-[#be185d] rounded-br-[32px] w-full py-3 self-center text-center ">
              <Text className="text-white font-black tracking-widest text-lg text-center"> Meesent Services</Text>
            </View>

            <View className="flex-row items-center mt-4 justify-center" style={{ gap: 12 }}>
              <Image source={{ uri: 'https://img.icons8.com/color/96/worker-male--v1.png' }} className="w-10 h-10" />
              <Image source={{ uri: 'https://img.icons8.com/color/96/plumber.png' }} className="w-10 h-10" />
              <Image source={{ uri: 'https://img.icons8.com/color/96/mechanic.png' }} className="w-10 h-10" />
              <Image source={{ uri: 'https://img.icons8.com/color/96/medical-doctor.png' }} className="w-10 h-10" />
              <Image source={{ uri: 'https://img.icons8.com/color/96/housekeeper-female.png' }} className="w-10 h-10" />
            </View>
          </View>

          <View className="px-4 mt-5">
            <Text className="text-black text-[13px] font-bold mb-3 w-[60%] leading-tight">
              {t('selection.services_subtitle', 'Appliances, Tech &\nProfessional Mart')}
            </Text>

            {/* 3D Products Images with Labels */}
            <View className="flex-row items-end justify-between px-1 mb-5 mt-2">
              <View className="items-center w-1/3">
                <Image source={require('../../assets/images/home_appliances.png')} className="w-20 h-20 mb-2" resizeMode="contain" />
                <Text className="text-[9px] font-bold text-gray-600 text-center">Home Appliances</Text>
              </View>
              <View className="items-center w-1/3">
                <Image source={require('../../assets/images/machinery_tools.png')} className="w-30 h-24 mb-2" resizeMode="contain" />
                <Text className="text-[9px] font-bold text-gray-600 text-center">Machinery & Tools</Text>
              </View>
              <View className="items-center w-1/3">
                <Image source={require('../../assets/images/industrial_supplies.png')} className="w-30 h-24 mb-2" resizeMode="contain" />
                <Text className="text-[9px] font-bold text-gray-600 text-center">Industrial Supplies</Text>
              </View>
            </View>

            {/* Bottom Gradient Button */}
            <LinearGradient
              colors={['#be185d', '#be185d']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ borderRadius: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text className="text-white font-bold text-sm tracking-wide mr-2">
                Explore Services & Products
              </Text>
              <Ionicons name="chevron-forward" size={16} color="white" />
            </LinearGradient>
          </View>
        </TouchableOpacity>

        {/* Promo Banner */}
        <View className="bg-white rounded-[24px] p-5 flex-row justify-between items-center mb-6 relative overflow-hidden h-36 border border-pink-50 shadow-sm shadow-pink-100/30">
          <View className="flex-1 pr-24 z-10 h-full justify-center">
            <Text className="text-black text-[12px] font-bold mb-4 leading-relaxed w-[95%]">
              Get best prices from your local service experts quickly and fast.
            </Text>
            <View className="flex-row items-center">
              <Ionicons name="location" size={16} color="#db2777" />
              <Text className="text-[#db2777] text-[11px] font-bold ml-1 tracking-wide">Connecting INDIA</Text>
            </View>
          </View>

          {/* Man Image */}
          <Image
            source={{ uri: 'https://img.icons8.com/color/144/businessman-pointing-left.png' }}
            className="absolute bottom-[-10px] right-[-10px] w-40 h-40"
            resizeMode="contain"
          />
        </View>

      </ScrollView>
    </LinearGradient>
  );
}
