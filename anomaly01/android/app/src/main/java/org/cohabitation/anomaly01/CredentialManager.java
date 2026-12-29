package org.cohabitation.anomaly01;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Manages Ambassador authentication credentials using Android Keystore encryption.
 *
 * The credential (Ambassador's local auth token) is:
 * - Entered manually by the user via a pairing dialog
 * - Encrypted with an AES-GCM key stored in Android Keystore (hardware-backed on supported devices)
 * - Stored encrypted in SharedPreferences (never in plaintext, shared storage, or logs)
 * - Never exposed to JavaScript — only used by native HTTP calls
 * - Revocable: clearing the credential deletes both the encrypted value and the keystore key
 */
public class CredentialManager {

    private static final String KEYSTORE_ALIAS = "anomaly01_ambassador_key";
    private static final String PREFS_NAME = "anomaly01_credentials";
    private static final String PREFS_KEY_ENCRYPTED = "ambassador_token_encrypted";
    private static final String PREFS_KEY_IV = "ambassador_token_iv";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final int GCM_TAG_LENGTH = 128;

    private final Context context;

    public CredentialManager(Context context) {
        this.context = context.getApplicationContext();
    }

    // --- Named credential support (for ADIN and future services) ---

    /** Store a named credential with Keystore-backed encryption. */
    public boolean storeNamed(String name, String value) {
        if (name == null || value == null || value.trim().isEmpty()) return false;
        String alias = "anomaly01_" + name + "_key";
        String encKey = name + "_encrypted";
        String ivKey = name + "_iv";
        try {
            SecretKey key = getOrCreateKey(alias);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(value.trim().getBytes(StandardCharsets.UTF_8));
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                    .putString(encKey, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                    .putString(ivKey, Base64.encodeToString(iv, Base64.NO_WRAP))
                    .apply();
            return true;
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "storeNamed(" + name + ") failed", e);
            return false;
        }
    }

    /** Retrieve a named credential (decrypted). Returns null if not stored. */
    public String getNamed(String name) {
        if (name == null) return null;
        String alias = "anomaly01_" + name + "_key";
        String encKey = name + "_encrypted";
        String ivKey = name + "_iv";
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String encB64 = prefs.getString(encKey, null);
            String ivB64 = prefs.getString(ivKey, null);
            if (encB64 == null || ivB64 == null) return null;

            KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
            ks.load(null);
            SecretKey key = (SecretKey) ks.getKey(alias, null);
            if (key == null) return null;

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_LENGTH,
                    Base64.decode(ivB64, Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(encB64, Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "getNamed(" + name + ") failed", e);
            return null;
        }
    }

    /** Check if a named credential exists. */
    public boolean hasNamed(String name) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(name + "_encrypted", null) != null;
    }

    /** Revoke a named credential — delete encrypted data and Keystore key. */
    public boolean revokeNamed(String name) {
        if (name == null) return false;
        String alias = "anomaly01_" + name + "_key";
        try {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                    .remove(name + "_encrypted").remove(name + "_iv").apply();
            KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
            ks.load(null);
            if (ks.containsAlias(alias)) ks.deleteEntry(alias);
            return true;
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "revokeNamed(" + name + ") failed", e);
            return false;
        }
    }

    private SecretKey getOrCreateKey(String alias) throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);
        if (keyStore.containsAlias(alias)) {
            return (SecretKey) keyStore.getKey(alias, null);
        }
        KeyGenerator keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        keyGen.init(new KeyGenParameterSpec.Builder(alias,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return keyGen.generateKey();
    }

    /**
     * Stores the Ambassador auth token encrypted in Android Keystore.
     * The plaintext token is never written to disk or shared storage.
     */
    public boolean storeCredential(String token) {
        if (token == null || token.trim().isEmpty()) return false;
        try {
            SecretKey key = getOrCreateKey();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(token.trim().getBytes(StandardCharsets.UTF_8));

            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit()
                    .putString(PREFS_KEY_ENCRYPTED, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                    .putString(PREFS_KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
                    .apply();
            return true;
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "Store failed", e);
            return false;
        }
    }

    /**
     * Retrieves the decrypted Ambassador auth token.
     * Returns null if no credential is stored or decryption fails.
     */
    public String getCredential() {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String encryptedB64 = prefs.getString(PREFS_KEY_ENCRYPTED, null);
            String ivB64 = prefs.getString(PREFS_KEY_IV, null);
            if (encryptedB64 == null || ivB64 == null) return null;

            byte[] encrypted = Base64.decode(encryptedB64, Base64.NO_WRAP);
            byte[] iv = Base64.decode(ivB64, Base64.NO_WRAP);

            KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
            keyStore.load(null);
            SecretKey key = (SecretKey) keyStore.getKey(KEYSTORE_ALIAS, null);
            if (key == null) return null;

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_LENGTH, iv));
            byte[] decrypted = cipher.doFinal(encrypted);
            return new String(decrypted, StandardCharsets.UTF_8);
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "Retrieve failed", e);
            return null;
        }
    }

    /**
     * Returns true if a credential is currently stored.
     */
    public boolean hasCredential() {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(PREFS_KEY_ENCRYPTED, null) != null;
    }

    /**
     * Revokes the stored credential by deleting both the encrypted value
     * and the Keystore key. After this, re-pairing is required.
     */
    public boolean revokeCredential() {
        try {
            // Delete encrypted data
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().clear().apply();

            // Delete the Keystore key
            KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
            keyStore.load(null);
            if (keyStore.containsAlias(KEYSTORE_ALIAS)) {
                keyStore.deleteEntry(KEYSTORE_ALIAS);
            }
            return true;
        } catch (Exception e) {
            android.util.Log.e("CredentialManager", "Revoke failed", e);
            return false;
        }
    }

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);

        if (keyStore.containsAlias(KEYSTORE_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEYSTORE_ALIAS, null);
        }

        KeyGenerator keyGen = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        keyGen.init(new KeyGenParameterSpec.Builder(KEYSTORE_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return keyGen.generateKey();
    }
}
