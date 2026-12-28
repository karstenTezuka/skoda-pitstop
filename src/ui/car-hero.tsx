import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { vehicleInfo } from '@/domain/vehicle';
import type { VehicleProfile } from '@/model/types';

import { CarArt } from './car-art';
import { carPhoto, type CarPhoto } from './car-photos';
import { AppText } from './text';
import { spacing, useTheme } from './theme';

interface CarHeroProps {
  profile: VehicleProfile;
}

/**
 * The owner's car at the top of the Car tab: a photo of the model when one is set up,
 * else a drawn car in the owner's paint colour (src/ui/car-art.tsx), with the car's details
 * underneath.
 */
export function CarHero({ profile }: CarHeroProps) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const vehicle = vehicleInfo(profile);
  const photo = carPhoto(vehicle);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showPhoto = photo != null && failedUri !== photo.uri;
  const details = [vehicle.trim, vehicle.engine, vehicle.gearbox].filter(Boolean).join(' · ');

  return (
    <View style={styles.wrap} accessible accessibilityRole={showPhoto ? 'image' : undefined} accessibilityLabel={`Your ${vehicle.displayName}`}>
      {showPhoto ? (
        <View style={styles.stage}>
          {/* The photo's own shadow is black, so on dark backgrounds a faint glow grounds the car instead. */}
          <Svg style={styles.floor} viewBox="0 0 100 20" preserveAspectRatio="none">
            <Defs>
              <RadialGradient id="floor" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={theme.label} stopOpacity={dark ? 0.14 : 0.06} />
                <Stop offset="1" stopColor={theme.label} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx="50" cy="10" rx="50" ry="10" fill="url(#floor)" />
          </Svg>
          <CroppedPhoto photo={photo} onError={() => setFailedUri(photo.uri)} />
        </View>
      ) : (
        <View style={styles.art}>
          <CarArt model={vehicle.spec.key} body={vehicle.spec.body} colourName={profile.colour} width={300} />
        </View>
      )}
      {details ? (
        <AppText variant="footnote" color="secondaryLabel" align="center" numberOfLines={1}>
          {details}
        </AppText>
      ) : null}
    </View>
  );
}

/** Shows only the car's part of the image, trimming VW's transparent padding. */
function CroppedPhoto({ photo, onError }: { photo: CarPhoto; onError: () => void }) {
  const [w, h] = photo.size;
  const [l, t, r, b] = photo.box;
  const boxW = r - l;
  const boxH = b - t;
  return (
    <View style={[styles.crop, { aspectRatio: boxW / boxH }]}>
      <Image
        source={{ uri: photo.uri }}
        cachePolicy="disk"
        recyclingKey={photo.uri}
        onError={onError}
        contentFit="fill"
        transition={250}
        style={{
          position: 'absolute',
          width: `${(w / boxW) * 100}%`,
          height: `${(h / boxH) * 100}%`,
          left: `${(-l / boxW) * 100}%`,
          top: `${(-t / boxH) * 100}%`,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    marginTop: -spacing.sm,
  },
  stage: {
    justifyContent: 'flex-end',
  },
  art: {
    alignItems: 'center',
  },
  floor: {
    position: 'absolute',
    left: '4%',
    right: '4%',
    bottom: -spacing.sm,
    height: 36,
  },
  crop: {
    width: '100%',
    overflow: 'hidden',
  },
});
