import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';

class LogEntryScreen extends ConsumerStatefulWidget {
  const LogEntryScreen({super.key});

  @override
  ConsumerState<LogEntryScreen> createState() => _LogEntryScreenState();
}

class _LogEntryScreenState extends ConsumerState<LogEntryScreen> {
  final weightController = TextEditingController(text: '82.4');
  final bmiController = TextEditingController(text: '27.2');
  final bodyFatController = TextEditingController(text: '23.1');
  final sleepScoreController = TextEditingController(text: '78');
  final sleepMinutesController = TextEditingController(text: '430');
  final deepSleepController = TextEditingController(text: '18');
  final awakeningsController = TextEditingController(text: '1');
  final symptomsController = TextEditingController(text: 'brain fog, fadiga');
  final notesController = TextEditingController(text: 'Dia puxado, concentração baixa.');
  final ocrController = TextEditingController(
    text: 'Peso 80,8 IMC 26,5 Gordura 21,1 Visceral 10 Agua 54 Massa muscular 35,2',
  );
  final mealReviewController = TextEditingController(
    text: 'Salada com azeite, frango grelhado e arroz integral',
  );

  String feedback = '';

  @override
  void dispose() {
    weightController.dispose();
    bmiController.dispose();
    bodyFatController.dispose();
    sleepScoreController.dispose();
    sleepMinutesController.dispose();
    deepSleepController.dispose();
    awakeningsController.dispose();
    symptomsController.dispose();
    notesController.dispose();
    ocrController.dispose();
    mealReviewController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final client = ref.watch(apiClientProvider);
    final session = ref.watch(sessionContextProvider);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Logs e Ingestão', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text('Bioimpedância manual'),
                const SizedBox(height: 8),
                TextField(
                  controller: weightController,
                  decoration: const InputDecoration(labelText: 'Peso (kg)'),
                  keyboardType: TextInputType.number,
                ),
                TextField(
                  controller: bmiController,
                  decoration: const InputDecoration(labelText: 'IMC'),
                  keyboardType: TextInputType.number,
                ),
                TextField(
                  controller: bodyFatController,
                  decoration: const InputDecoration(labelText: '% Gordura'),
                  keyboardType: TextInputType.number,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final response = await client.submitBodyComposition(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      weightKg: double.parse(weightController.text),
                      bmi: double.tryParse(bmiController.text),
                      bodyFatPercent: double.tryParse(bodyFatController.text),
                    );
                    setState(() => feedback = 'Bioimpedância salva: ${response['weight_kg']}kg');
                  },
                  child: const Text('Salvar bioimpedância'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text('Sono manual'),
                const SizedBox(height: 8),
                TextField(
                  controller: sleepScoreController,
                  decoration: const InputDecoration(labelText: 'Score'),
                  keyboardType: TextInputType.number,
                ),
                TextField(
                  controller: sleepMinutesController,
                  decoration: const InputDecoration(labelText: 'Sono total (min)'),
                  keyboardType: TextInputType.number,
                ),
                TextField(
                  controller: deepSleepController,
                  decoration: const InputDecoration(labelText: '% Sono profundo'),
                  keyboardType: TextInputType.number,
                ),
                TextField(
                  controller: awakeningsController,
                  decoration: const InputDecoration(labelText: 'Despertares'),
                  keyboardType: TextInputType.number,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final response = await client.submitSleep(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      score: int.parse(sleepScoreController.text),
                      totalMinutes: int.parse(sleepMinutesController.text),
                      deepSleepPercent: double.parse(deepSleepController.text),
                      awakenings: int.parse(awakeningsController.text),
                    );
                    setState(() => feedback = 'Sono salvo: score ${response['score']}');
                  },
                  child: const Text('Salvar sono'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text('Sintomas e aderência'),
                const SizedBox(height: 8),
                TextField(
                  controller: symptomsController,
                  decoration: const InputDecoration(labelText: 'Sintomas (vírgula)'),
                ),
                TextField(
                  controller: notesController,
                  decoration: const InputDecoration(labelText: 'Notas'),
                  maxLines: 3,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    await client.submitSymptoms(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      symptoms: symptomsController.text
                          .split(',')
                          .map((item) => item.trim())
                          .where((item) => item.isNotEmpty)
                          .toList(),
                      fatigueScore: 7,
                      cognitiveClarityScore: 4,
                      notes: notesController.text,
                    );
                    await client.submitAdherence(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      followedMealSequence: true,
                      hydrationCompletedPercent: 72,
                      completedTraining: false,
                      fastingWindowCompleted: true,
                    );
                    setState(() => feedback = 'Sintomas e aderência enviados.');
                  },
                  child: const Text('Salvar sintomas + aderência'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text('Vision mock'),
                const SizedBox(height: 8),
                TextField(
                  controller: ocrController,
                  decoration: const InputDecoration(
                    labelText: 'Texto OCR/base64 simulado',
                  ),
                  maxLines: 4,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final response = await client.submitVisionMock(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      assetType: 'body_composition',
                      ocrLikeText: ocrController.text,
                    );
                    if (response['review_item'] != null) {
                      setState(() => feedback =
                          'Baixa confiança detectada; extração enviada para revisão humana.');
                    } else {
                      setState(() => feedback = 'Vision confirmado: ${response['kind']}');
                    }
                  },
                  child: const Text('Executar extração'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text('Revisão de refeição'),
                const SizedBox(height: 8),
                TextField(
                  controller: mealReviewController,
                  decoration: const InputDecoration(
                    labelText: 'Texto OCR/descrição do prato',
                  ),
                  maxLines: 3,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final response = await client.reviewMealPhotoMock(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      ocrLikeText: mealReviewController.text,
                    );
                    if (response['review_item'] != null) {
                      setState(() => feedback =
                          'Revisão de refeição enviada para curadoria humana.');
                    } else {
                      setState(() => feedback =
                          'Refeição analisada: ${response['meal_analysis']['summary']}');
                    }
                  },
                  child: const Text('Validar refeição'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (feedback.isNotEmpty) Text(feedback),
      ],
    );
  }
}
