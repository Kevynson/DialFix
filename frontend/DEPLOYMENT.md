# DialFix - Guide de Déploiement

## ⚠️ Limitation importante d'Expo Go

**Expo Go ne permet PAS la modification des contacts.**

L'erreur suivante apparaît sur Android :
```
android.content.OperationApplicationException: Insert into content://com.android.contacts/data returned no result
```

Ceci est une **limitation documentée par Expo** : 
https://docs.expo.dev/versions/latest/sdk/contacts/

## ✅ Solution : Créer un Development Build

Pour que DialFix puisse modifier les contacts, vous devez créer un Development Build.

### Prérequis
- Compte Expo (gratuit) : https://expo.dev
- EAS CLI installé : `npm install -g eas-cli`

### Étapes

1. **Se connecter à Expo**
   ```bash
   cd frontend
   eas login
   ```

2. **Configurer le projet**
   ```bash
   eas build:configure
   ```

3. **Créer le build Android**
   ```bash
   eas build --profile development --platform android
   ```

4. **Installer l'APK**
   - Téléchargez l'APK depuis la console Expo
   - Installez-le sur votre appareil Android
   - L'app aura maintenant les permissions WRITE_CONTACTS

### Pour iOS
```bash
eas build --profile development --platform ios
```

## Fonctionnalités qui marchent sur Expo Go

✅ Visualisation des contacts
✅ Sélection/désélection des contacts
✅ Sauvegarde manuelle (icône disquette)
✅ Historique
✅ Sélecteur de pays

## Fonctionnalités qui nécessitent un Development Build

❌ Transformation des contacts
❌ Restauration depuis l'historique

## Notes sur les contacts synchronisés

Même avec un Development Build, certains contacts synchronisés (Google, iCloud) peuvent échouer à se modifier. C'est une protection Android/iOS.

**Solutions possibles :**
1. Désynchroniser les contacts avant modification
2. Créer des copies locales des contacts
3. Modifier uniquement les contacts locaux

## Support

Pour toute question, consultez la documentation Expo :
- https://docs.expo.dev/build/introduction/
- https://docs.expo.dev/versions/latest/sdk/contacts/
