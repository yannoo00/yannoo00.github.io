---
title: '[gachamind] AWS 서버 인프라 구성'
date: 2026-12-04
categories:
  - Cloud
  - Network
tags: []
last_modified_at: 2026-12-06
---

캐치마인드 게임 서비스의 AWS 기반 인프라 구성  
게임 자체는 MSA식으로 여러 서비스로 나뉘어 구성되어있음

<br />

![](/img/posts/2026/12/mxboboml6ac8.drawio.svg "아키텍처")

서비스 종류

- web

  - 화면 렌더링, 다른 서비스들로 연결되는 서비스(BFF)
- match-making

  - 게임 매치메이킹 -> redis에서 각 세션의 상태를 체크해서 유저를 어디 프로세스에 보낼지 결정(하지만 실시간 최신 상태는 game-session에 메모리에있고 redis는 20초 지연 사본임)
- game-session

  - 게임(캐치마인드)이 진행되는 세션
- gs-gateway

  - 웹소켓을 방이 있는 game session으로 이어줌 - 브라우저와 AWS 인프라를 연결하는 ALB는 어떤 '서비스'로 보낼지 까지만 결정할 수 있고, 같은 서비스의 여러 프로세스중 하나를 특정해서 보낼 수가 없음. gs-gateway는 match-making 서버가 결정한 프로세스로 유저의 웹소켓을 연결할 수 있게끔 중계(redis에서 각 세션의 주소를 읽고 전달)
- user

  - 유저 데이터를 DB에서 읽고 쓰는 서비스
- results-worker

  - 게임 결과를 MQ에서 받아 user 서비스에 전달
- DB(postgreSQL)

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
- 보안
  - DB와 상태 서버는 인터넷 연결 없이 구성
- 장애 감지
  - 일단 로깅만(alert 등을 추가할 수 있을 것)

<br />

<br />

### 요구사항 대응

<br />

가용성

- multi AZ로 구성하여 web 등 상태 없는 서비스를 이중화
- core 서버(상태)는 한 AZ에만 있으면서 다운 시 실행 -> 재실행 될 때까지 서비스 중단

<br />

데이터 손실 <= 1분 (RPO)

- 60초마다 S3에 백업
- S3는 버저닝으로 백업을 7일까지 보관

<br />

장애 복구 30분 (RTO)

- core ASG(min=max=1, 사설 서브넷 두 곳)가 인스턴스나 AZ가 죽으면 다른 AZ에 새로 띄움
- postgres는 빈 디스크를 보고 S3에서 베이스 백업을 받고 WAL을 재생한 뒤 승격

  - WAL(Write Ahead Logging): 실제 테이브 파일을 수정하기 전에 어떻게 바꿀지 먼저 적어두는 파일 - DML 쿼리문 같은걸 저장하는것이 아니라 실제로 어떤 파일의 어떤 데이터가 어떻게 바뀌었는지 저장되는 것 -> WAL만 전부 있으면 데이터 재현이 가능한 것
  - 예)   
    \[Heap/INSERT] rel users(16384) 블록 12, 오프셋 7 에 튜플 바이트 {...}
      
    \[Btree/INSERT] rel users_pkey 블록 3 에 키 (id=105) → (12,7)
      
    \[Btree/INSERT] rel users_username_key 블록 5 에 키 ('kim') → (12,7)
    \[Transaction/COMMIT] xid 7731 커밋

<br />

확장성 - 저녁\~밤 시간대 피크

- game-session 태스크(샤드)가 CPU 60%를 목표로 1\~8개 사이에서 자동 조정(늘릴 때 쿨다운 60초, 줄일 때 300초)
- 게임 진행 중인 방이 있는 태스크는 scale-in 보호를 걸어 내려가지 않게 설정

<br />

보안

- core 서버는 사설 서브넷에 있으면서 다른 네트워크로 들어오는 곳 없음
- 나가는 쪽은 NAT으로 열려있음

<br />

로깅

- CloudWatch가 7일 기간의 로깅
