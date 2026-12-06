---
title: '[gachamind] AWS 서버 인프라 구성'
date: 2026-12-04
categories:
  - Cloud
  - Network
tags: []
last_modified_at: 2026-12-06
---

MSA로 구성한 캐치마인드 서비스

<br />

<br />

<br />

<br />

<br />

AWS 인프라 기반 게임 서비스 아키텍처 - 1차 구성

![](/img/posts/2026/12/mx8s45dh9do6.drawio.svg)

<br />

<br />

<br />

AWS 인프라 기반 게임 서비스 아키텍처 - 2차 구성

![](/img/posts/2026/12/mxbld1q8tv0j.drawio.svg)

가상의 요구사항을 설정하고 그것을 만족하기 위한 아키텍처를 구성했다.

<br />

**요구사항**

- 가용성
  - AZ 하나가 다운되어도 버틸 수 있게
- 데이터 손실(RPO, Recovery Point Objective)
  - 장애 발생 시 최대 1분 데이터까지 손실 감당
- 복구 시간(RTO, Recovery Time Objective)
  - 장애 발생 이후 자동 30분 이내 서비스 복구
- *비용*
  - *필요할 때만 켤 수 있는 구조면 좋음, DB는 AWS 서비스를 사용하지 않고 구현하여 절약 필요*
- 확장성
  - 게임 서비스 특성상 저녁 시간대(18\~24시)에 몰린다고 가정
- 성능
  - 캐치마인드 플레이 기준 현재 ec2의 CPU 사양으로 충분하다고 판단
  - (어떻게 구체적으로 요구할 것인가?)
- 보안
  - DB와 상태 서버는 인터넷 연결 없이 구성
- 장애 감지
  - 일단 로깅만(alert 등을 추가할 수 있을 것)

<br />

<br />

### 요구사항 대응

<br />

가용성 

- multi AZ로 구성하여 web 서비스를 이중화
- core 서버(상태)는 한 AZ에만 있으면서 다운 시 실행 -> 재실행 될 때까지 서비스 중단
- <br />
