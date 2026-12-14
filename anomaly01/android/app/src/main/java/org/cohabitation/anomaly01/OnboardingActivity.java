package org.cohabitation.anomaly01;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.view.View;
import android.view.animation.AlphaAnimation;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * First-launch experience with splash screen and two independent choices:
 * 1. Use Anomaly as a regular app or the default home environment
 * 2. Optionally participate as a network node (off by default)
 *
 * Node participation cannot activate an unfinished contribution system.
 */
public class OnboardingActivity extends Activity {

    private static final String PREFS_NAME = "anomaly01_prefs";
    private static final String KEY_ONBOARDING_COMPLETE = "onboarding_complete";
    private static final String KEY_USE_AS_HOME = "use_as_home";
    private static final String KEY_NODE_PARTICIPANT = "node_participant";

    private View splashView;
    private View choicesView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_ONBOARDING_COMPLETE, false)) {
            launchMain();
            return;
        }

        // Build the layout programmatically (no XML dependency on specific views)
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0A0A0E);
        root.setGravity(android.view.Gravity.CENTER);

        // ── Splash screen ──
        splashView = buildSplash(root);
        root.addView(splashView);

        // ── Choices (hidden initially) ──
        choicesView = buildChoices(root, prefs);
        choicesView.setVisibility(View.GONE);
        root.addView(choicesView);

        setContentView(root);

        // Fade splash → choices after 2.5 seconds
        new Handler().postDelayed(() -> {
            AlphaAnimation fadeOut = new AlphaAnimation(1f, 0f);
            fadeOut.setDuration(600);
            fadeOut.setFillAfter(true);
            splashView.startAnimation(fadeOut);

            new Handler().postDelayed(() -> {
                splashView.setVisibility(View.GONE);
                choicesView.setVisibility(View.VISIBLE);
                AlphaAnimation fadeIn = new AlphaAnimation(0f, 1f);
                fadeIn.setDuration(600);
                choicesView.startAnimation(fadeIn);
            }, 600);
        }, 2500);
    }

    private View buildSplash(LinearLayout parent) {
        LinearLayout splash = new LinearLayout(this);
        splash.setOrientation(LinearLayout.VERTICAL);
        splash.setGravity(android.view.Gravity.CENTER);
        splash.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT));

        // Anomaly 01 original emblem
        android.widget.ImageView emblem = new android.widget.ImageView(this);
        try {
            java.io.InputStream is = getAssets().open("anomaly01-emblem.png");
            android.graphics.drawable.Drawable d = android.graphics.drawable.Drawable.createFromStream(is, null);
            emblem.setImageDrawable(d);
            is.close();
        } catch (Exception e) {
            // Fallback to text if asset missing
        }
        LinearLayout.LayoutParams emblemParams = new LinearLayout.LayoutParams(320, 320);
        emblemParams.gravity = android.view.Gravity.CENTER;
        emblem.setLayoutParams(emblemParams);
        emblem.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);

        TextView title = new TextView(this);
        title.setText("ANOMALY 01");
        title.setTextColor(0xFFE8E8EC);
        title.setTextSize(28);
        title.setGravity(android.view.Gravity.CENTER);
        title.setLetterSpacing(0.15f);
        title.setPadding(0, 24, 0, 8);

        TextView subtitle = new TextView(this);
        subtitle.setText("Your phone. Your intelligence. Your network.");
        subtitle.setTextColor(0xFF8888A0);
        subtitle.setTextSize(14);
        subtitle.setGravity(android.view.Gravity.CENTER);

        splash.addView(emblem);
        splash.addView(title);
        splash.addView(subtitle);
        return splash;
    }

    private View buildChoices(LinearLayout parent, SharedPreferences prefs) {
        LinearLayout choices = new LinearLayout(this);
        choices.setOrientation(LinearLayout.VERTICAL);
        choices.setPadding(64, 48, 64, 48);
        choices.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT));

        // Welcome
        TextView welcome = new TextView(this);
        welcome.setText("Welcome to Anomaly");
        welcome.setTextColor(0xFFE8E8EC);
        welcome.setTextSize(22);
        welcome.setPadding(0, 0, 0, 32);
        choices.addView(welcome);

        // Choice 1: Home environment
        TextView homeLabel = new TextView(this);
        homeLabel.setText("How would you like to use Anomaly?");
        homeLabel.setTextColor(0xFFB0B0C0);
        homeLabel.setTextSize(14);
        homeLabel.setPadding(0, 0, 0, 16);
        choices.addView(homeLabel);

        Button btnApp = new Button(this);
        btnApp.setText("Use as an app");
        btnApp.setTextColor(0xFFE8E8EC);
        btnApp.setBackgroundColor(0xFF1E1E28);
        btnApp.setPadding(32, 24, 32, 24);

        Button btnHome = new Button(this);
        btnHome.setText("Set as my home screen");
        btnHome.setTextColor(0xFF6C8CFF);
        btnHome.setBackgroundColor(0xFF1E1E28);
        btnHome.setPadding(32, 24, 32, 24);

        final boolean[] useAsHome = {false};
        btnApp.setOnClickListener(v -> {
            useAsHome[0] = false;
            btnApp.setBackgroundColor(0xFF6C8CFF);
            btnApp.setTextColor(0xFFFFFFFF);
            btnHome.setBackgroundColor(0xFF1E1E28);
            btnHome.setTextColor(0xFF6C8CFF);
        });
        btnHome.setOnClickListener(v -> {
            useAsHome[0] = true;
            btnHome.setBackgroundColor(0xFF6C8CFF);
            btnHome.setTextColor(0xFFFFFFFF);
            btnApp.setBackgroundColor(0xFF1E1E28);
            btnApp.setTextColor(0xFFE8E8EC);
        });

        // Default: app mode selected
        btnApp.setBackgroundColor(0xFF6C8CFF);
        btnApp.setTextColor(0xFFFFFFFF);

        choices.addView(btnApp);
        LinearLayout.LayoutParams btnParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        btnParams.topMargin = 12;
        choices.addView(btnHome, btnParams);

        // Choice 2: Node participation
        TextView nodeLabel = new TextView(this);
        nodeLabel.setText("\nNetwork participation");
        nodeLabel.setTextColor(0xFFB0B0C0);
        nodeLabel.setTextSize(14);
        nodeLabel.setPadding(0, 24, 0, 8);
        choices.addView(nodeLabel);

        CheckBox nodeCheck = new CheckBox(this);
        nodeCheck.setText("Help build the Anomaly network by sharing spare computing power");
        nodeCheck.setTextColor(0xFF8888A0);
        nodeCheck.setTextSize(13);
        nodeCheck.setChecked(false); // OFF by default
        choices.addView(nodeCheck);

        TextView nodeNote = new TextView(this);
        nodeNote.setText("This feature is not yet operational. Participation stays off until the system is ready and you turn it on.");
        nodeNote.setTextColor(0xFFFFB86C);
        nodeNote.setTextSize(11);
        nodeNote.setPadding(0, 8, 0, 32);
        choices.addView(nodeNote);

        // Continue
        Button btnContinue = new Button(this);
        btnContinue.setText("Get Started");
        btnContinue.setTextColor(0xFFFFFFFF);
        btnContinue.setBackgroundColor(0xFF6C8CFF);
        btnContinue.setTextSize(16);
        btnContinue.setPadding(32, 24, 32, 24);
        btnContinue.setOnClickListener(v -> {
            prefs.edit()
                    .putBoolean(KEY_ONBOARDING_COMPLETE, true)
                    .putBoolean(KEY_USE_AS_HOME, useAsHome[0])
                    .putBoolean(KEY_NODE_PARTICIPANT, nodeCheck.isChecked())
                    .apply();

            if (useAsHome[0]) {
                // Offer to set as default home
                try {
                    Intent homeIntent = new Intent(android.provider.Settings.ACTION_HOME_SETTINGS);
                    homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(homeIntent);
                } catch (Exception e) {
                    // Settings not available — proceed anyway
                }
            }
            launchMain();
        });
        choices.addView(btnContinue, btnParams);

        return choices;
    }

    private void launchMain() {
        Intent intent = new Intent(this, LauncherActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(intent);
        finish();
    }
}
