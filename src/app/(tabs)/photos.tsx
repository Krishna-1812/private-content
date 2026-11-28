import { Camera, ImagePlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, EmptyState, FadeIn, IconButton, Screen } from '@/components/ui';
import { CATEGORIES } from '@/features/vault/categories';
import { spacing } from '@/theme';

export default function PhotosScreen() {
  const { t } = useTranslation();
  const photos = CATEGORIES.photos;
  return (
    <Screen
      withTabBar
      title={t('photos.title')}
      subtitle={t('photos.subtitle')}
      headerRight={<IconButton icon={Camera} accessibilityLabel={t('home.actionPrivateCamera')} />}
    >
      <FadeIn index={1}>
        <View style={styles.chipRow}>
          <Chip label={t('common.phase', { n: photos.phase })} tone="accent" dot />
        </View>
        <EmptyState
          icon={ImagePlus}
          gradient={photos.gradient}
          title={t('categoryEmpty.photos.title')}
          body={t('categoryEmpty.photos.body')}
          ctaLabel={t('categoryEmpty.photos.cta')}
        />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: { alignItems: 'center', marginTop: spacing.md },
});
