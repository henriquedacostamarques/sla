import 'package:flutter/material.dart';

import '../features/dashboard/dashboard_screen.dart';
import '../features/logs/log_entry_screen.dart';
import '../features/profiles/profile_screen.dart';
import '../features/reports/report_screen.dart';
import '../features/uploads/protocol_upload_screen.dart';

class IntegrativeHealthApp extends StatelessWidget {
  const IntegrativeHealthApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Integrative Health MVP',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2D6A4F)),
        useMaterial3: true,
      ),
      home: const HomeShell(),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int currentIndex = 0;

  static const pages = [
    DashboardScreen(),
    LogEntryScreen(),
    ProtocolUploadScreen(),
    ReportScreen(),
    ProfileScreen(),
  ];

  static const destinations = [
    NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Hoje'),
    NavigationDestination(icon: Icon(Icons.edit_note_outlined), label: 'Logs'),
    NavigationDestination(icon: Icon(Icons.cloud_upload_outlined), label: 'Uploads'),
    NavigationDestination(icon: Icon(Icons.analytics_outlined), label: 'Relatórios'),
    NavigationDestination(icon: Icon(Icons.person_outline), label: 'Perfil'),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(child: pages[currentIndex]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: currentIndex,
        destinations: destinations,
        onDestinationSelected: (index) => setState(() => currentIndex = index),
      ),
    );
  }
}

