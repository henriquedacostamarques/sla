import 'dart:convert';

import 'package:http/http.dart' as http;

import '../session_context.dart';

class HealthApiClient {
  HealthApiClient({
    http.Client? httpClient,
    this.apiBaseUrl = 'http://10.0.2.2:4000',
  }) : _httpClient = httpClient ?? http.Client();

  final http.Client _httpClient;
  final String apiBaseUrl;

  Future<Map<String, dynamic>> fetchTenantOverview({
    required String tenantId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/tenants/$tenantId/overview'),
    );
    return _decode(response);
  }

  Future<List<dynamic>> listProfiles({
    required String tenantId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/tenants/$tenantId/profiles'),
    );
    return _decodeList(response);
  }

  Future<Map<String, dynamic>> createProfile({
    required String tenantId,
    required String name,
    required String relationship,
    required int ageYears,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/profiles'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'name': name,
        'relationship': relationship,
        'age_years': ageYears,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> updateProfileMedications({
    required String tenantId,
    required String profileId,
    required List<Map<String, dynamic>> medications,
  }) async {
    final response = await _httpClient.put(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/medications'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'medications': medications,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> fetchProfilePreferences({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/preferences?tenant_id=$tenantId'),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> updateProfilePreferences({
    required String tenantId,
    required String profileId,
    required Map<String, dynamic> preferences,
  }) async {
    final response = await _httpClient.put(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/preferences'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        ...preferences,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> fetchTrainingSchedule({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/training-schedule?tenant_id=$tenantId'),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> updateTrainingSchedule({
    required String tenantId,
    required String profileId,
    required List<Map<String, dynamic>> entries,
  }) async {
    final response = await _httpClient.put(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/training-schedule'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'entries': entries,
      }),
    );
    return _decode(response);
  }

  Future<List<dynamic>> fetchProtocolSelections({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/protocol-selections?tenant_id=$tenantId'),
    );
    return _decodeList(response);
  }

  Future<Map<String, dynamic>> updateProtocolSelection({
    required String tenantId,
    required String profileId,
    required String layer,
    required String? rulesetId,
    required bool enabled,
  }) async {
    final response = await _httpClient.put(
      Uri.parse('$apiBaseUrl/v1/profiles/$profileId/protocol-selections/$layer'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'ruleset_id': rulesetId,
        'enabled': enabled,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> fetchSnapshot({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/snapshots/$tenantId/$profileId'),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> createDailyScript({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/consultations/daily-script'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> createShoppingList({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/consultations/shopping-list'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
      }),
    );
    return _decode(response);
  }

  Future<List<dynamic>> listDailyScripts({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse(
        '$apiBaseUrl/v1/daily-scripts?tenant_id=$tenantId&profile_id=$profileId',
      ),
    );
    return _decodeList(response);
  }

  Future<List<dynamic>> listRecommendationRuns({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse(
        '$apiBaseUrl/v1/recommendation-runs?tenant_id=$tenantId&profile_id=$profileId',
      ),
    );
    return _decodeList(response);
  }

  Future<List<dynamic>> listAlerts({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/alerts?tenant_id=$tenantId&profile_id=$profileId'),
    );
    return _decodeList(response);
  }

  Future<List<dynamic>> listAuditEvents({
    required String tenantId,
    String? profileId,
  }) async {
    final suffix = profileId != null ? '&profile_id=$profileId' : '';
    final response = await _httpClient.get(
      Uri.parse('$apiBaseUrl/v1/audit-events?tenant_id=$tenantId$suffix'),
    );
    return _decodeList(response);
  }

  Future<Map<String, dynamic>> submitProtocolText({
    required String tenantId,
    required String profileId,
    required String layer,
    required String fileName,
    required String rawText,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/protocols/documents'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'layer': layer,
        'file_name': fileName,
        'content_type': 'text/plain',
        'raw_text': rawText,
      }),
    );
    return _decode(response);
  }

  Future<List<dynamic>> listProtocolRulesets({
    required String tenantId,
    required String profileId,
  }) async {
    final response = await _httpClient.get(
      Uri.parse(
        '$apiBaseUrl/v1/protocols/rulesets?tenant_id=$tenantId&profile_id=$profileId',
      ),
    );
    return _decodeList(response);
  }

  Future<Map<String, dynamic>> submitBodyComposition({
    required String tenantId,
    required String profileId,
    required double weightKg,
    double? bmi,
    double? bodyFatPercent,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/logs/body-composition'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'source': 'manual',
        'captured_at': DateTime.now().toUtc().toIso8601String(),
        'weight_kg': weightKg,
        'bmi': bmi,
        'body_fat_percent': bodyFatPercent,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> submitSleep({
    required String tenantId,
    required String profileId,
    required int score,
    required int totalMinutes,
    required double deepSleepPercent,
    required int awakenings,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/logs/sleep'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'source': 'manual',
        'captured_at': DateTime.now().toUtc().toIso8601String(),
        'score': score,
        'total_sleep_minutes': totalMinutes,
        'deep_sleep_percent': deepSleepPercent,
        'awakenings_count': awakenings,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> submitSymptoms({
    required String tenantId,
    required String profileId,
    required List<String> symptoms,
    int? fatigueScore,
    int? cognitiveClarityScore,
    String? notes,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/logs/symptoms'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'captured_at': DateTime.now().toUtc().toIso8601String(),
        'symptoms': symptoms,
        'fatigue_score': fatigueScore,
        'cognitive_clarity_score': cognitiveClarityScore,
        'notes': notes,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> submitAdherence({
    required String tenantId,
    required String profileId,
    bool? followedMealSequence,
    double? hydrationCompletedPercent,
    bool? completedTraining,
    bool? fastingWindowCompleted,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/logs/adherence'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'captured_at': DateTime.now().toUtc().toIso8601String(),
        'followed_meal_sequence': followedMealSequence,
        'hydration_completed_percent': hydrationCompletedPercent,
        'completed_training': completedTraining,
        'fasting_window_completed': fastingWindowCompleted,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> submitVisionMock({
    required String tenantId,
    required String profileId,
    required String assetType,
    required String ocrLikeText,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/vision/extract'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'asset_type': assetType,
        'content_type': 'text/plain',
        'base64_data': base64Encode(utf8.encode(ocrLikeText)),
        'captured_at': DateTime.now().toUtc().toIso8601String(),
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> reviewMealPhotoMock({
    required String tenantId,
    required String profileId,
    required String ocrLikeText,
  }) async {
    final response = await _httpClient.post(
      Uri.parse('$apiBaseUrl/v1/vision/meal-review'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'tenant_id': tenantId,
        'profile_id': profileId,
        'asset_type': 'meal_photo',
        'content_type': 'text/plain',
        'base64_data': base64Encode(utf8.encode(ocrLikeText)),
        'captured_at': DateTime.now().toUtc().toIso8601String(),
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> fetchEvolutionReport({
    required String tenantId,
    required String profileId,
    required String biomarker,
  }) async {
    final response = await _httpClient.get(
      Uri.parse(
        '$apiBaseUrl/v1/reports/evolution?tenant_id=$tenantId&profile_id=$profileId&biomarker=$biomarker',
      ),
    );
    return _decode(response);
  }

  SessionContext demoContext() {
    return const SessionContext(
      tenantId: demoTenantId,
      profileId: demoProfileId,
    );
  }

  Map<String, dynamic> _decode(http.Response response) {
    final jsonBody = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400) {
      throw Exception(jsonBody['message'] ?? 'API error');
    }
    return jsonBody;
  }

  List<dynamic> _decodeList(http.Response response) {
    final jsonBody = jsonDecode(response.body) as List<dynamic>;
    if (response.statusCode >= 400) {
      throw Exception('API error');
    }
    return jsonBody;
  }
}
